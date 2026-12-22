import { bitmaskFromAcronyms } from "./mods";
import type {
  BeatmapHeaderInfo,
  ClientMode,
  GameMode,
  PageContext,
  ParsedScoreContext,
} from "./types";

const BEATMAPSET_URL_RE =
  /^https?:\/\/(?:osu|old)\.ppy\.sh\/(?:s|beatmapsets)\/(\d+)(?:\/?#?(osu|taiko|fruits|mania)\/(\d+))?/i;

const BEATMAP_DIRECT_URL_RE =
  /^https?:\/\/(?:osu|old)\.ppy\.sh\/(?:b|beatmaps)\/(\d+)/i;

const SCORE_URL_RE =
  /^https?:\/\/(?:osu|old)\.ppy\.sh\/scores\/(?:(osu|taiko|fruits|mania)\/)?(\d+)/i;

export type ParsedOsuUrl =
  | {
      kind: "beatmapset";
      beatmapSetId: number;
      mode?: GameMode;
      beatmapId?: number;
    }
  | {
      kind: "beatmap";
      beatmapId: number;
    }
  | {
      kind: "score";
      scoreId: number;
      mode?: GameMode;
      url: string;
    };

export function normalizeMode(raw: unknown): GameMode {
  if (typeof raw === "number") {
    if (raw === 1) return "taiko";
    if (raw === 2) return "catch";
    if (raw === 3) return "mania";
    return "osu";
  }
  const s = String(raw ?? "").trim().toLowerCase();
  if (s === "taiko" || s === "1") return "taiko";
  if (s === "catch" || s === "fruits" || s === "ctb" || s === "2") return "catch";
  if (s === "mania" || s === "3") return "mania";
  return "osu";
}

export function parseOsuUrl(url: string): ParsedOsuUrl | null {
  if (!url) return null;
  const scoreMatch = url.match(SCORE_URL_RE);
  if (scoreMatch) {
    return {
      kind: "score",
      mode: scoreMatch[1] ? normalizeMode(scoreMatch[1]) : undefined,
      scoreId: Number(scoreMatch[2]),
      url,
    };
  }
  const setMatch = url.match(BEATMAPSET_URL_RE);
  if (setMatch) {
    return {
      kind: "beatmapset",
      beatmapSetId: Number(setMatch[1]),
      mode: setMatch[2] ? normalizeMode(setMatch[2]) : undefined,
      beatmapId: setMatch[3] ? Number(setMatch[3]) : undefined,
    };
  }
  const directMatch = url.match(BEATMAP_DIRECT_URL_RE);
  if (directMatch) {
    return {
      kind: "beatmap",
      beatmapId: Number(directMatch[1]),
    };
  }
  return null;
}

export function isSupportedOsuUrl(url: string | undefined): boolean {
  return Boolean(url && parseOsuUrl(url) !== null);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function buildBeatmapHeaderFromJson(jsonData: any, urlInfo: ParsedOsuUrl): BeatmapHeaderInfo | null {
  if (!jsonData || typeof jsonData !== "object") return null;
  const beatmaps = Array.isArray(jsonData.beatmaps) ? jsonData.beatmaps : [];
  if (beatmaps.length === 0) return null;

  const wantedBid =
    urlInfo.kind === "beatmapset"
      ? urlInfo.beatmapId
      : urlInfo.kind === "beatmap"
      ? urlInfo.beatmapId
      : undefined;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let chosen = wantedBid ? beatmaps.find((b: any) => Number(b?.id) === wantedBid) : undefined;
  if (!chosen) {
    // Pick highest SR or first difficulty if URL has no hash
    chosen = beatmaps[0];
  }
  if (!chosen || !chosen.id) return null;

  const mode =
    urlInfo.kind === "beatmapset" && urlInfo.mode
      ? urlInfo.mode
      : normalizeMode(chosen.mode ?? chosen.mode_int);

  return {
    beatmapSetId: Number(jsonData.id ?? chosen.beatmapset_id ?? 0),
    beatmapId: Number(chosen.id),
    mode,
    title: String(jsonData.title ?? "Unknown"),
    artist: String(jsonData.artist ?? "Unknown"),
    difficultyName: String(chosen.version ?? "Unknown"),
    creator: jsonData.creator ? String(jsonData.creator) : undefined,
    lastUpdated: jsonData.last_updated ? String(jsonData.last_updated) : undefined,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function parseScorePayload(rawPayload: any, url: string, fallbackMode?: GameMode): PageContext | null {
  if (!rawPayload || typeof rawPayload !== "object") return null;
  const payload =
    rawPayload.score && typeof rawPayload.score === "object" ? rawPayload.score : rawPayload;

  const beatmapObj =
    payload.beatmap && typeof payload.beatmap === "object" ? payload.beatmap : {};
  const beatmapsetObj =
    payload.beatmapset && typeof payload.beatmapset === "object"
      ? payload.beatmapset
      : beatmapObj.beatmapset && typeof beatmapObj.beatmapset === "object"
      ? beatmapObj.beatmapset
      : {};

  const beatmapId = Number(payload.beatmap_id ?? beatmapObj.id ?? 0);
  if (!beatmapId) return null;

  const beatmapSetId = Number(
    beatmapsetObj.id ?? beatmapObj.beatmapset_id ?? payload.beatmapset_id ?? 0
  );

  const mode: GameMode =
    payload.ruleset_id !== undefined && payload.ruleset_id !== null
      ? normalizeMode(payload.ruleset_id)
      : payload.mode || beatmapObj.mode
      ? normalizeMode(payload.mode ?? beatmapObj.mode)
      : fallbackMode ?? "osu";

  // Extract mods, custom speed_change clockRate, and structured modsJson
  const rawMods = Array.isArray(payload.mods) ? payload.mods : [];
  const acronyms: string[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const normalizedModObjs: any[] = [];
  let hasCustomSettings = false;
  let customClockRate: number | null = null;

  for (const item of rawMods) {
    if (typeof item === "string") {
      const acr = item.trim().toUpperCase();
      if (acr) {
        acronyms.push(acr);
        normalizedModObjs.push({ acronym: acr });
      }
    } else if (item && typeof item === "object" && item.acronym) {
      const acr = String(item.acronym).trim().toUpperCase();
      acronyms.push(acr);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const obj: any = { acronym: acr };
      if (item.settings && typeof item.settings === "object" && Object.keys(item.settings).length > 0) {
        obj.settings = item.settings;
        hasCustomSettings = true;
        if (
          typeof item.settings.speed_change === "number" &&
          Number.isFinite(item.settings.speed_change) &&
          item.settings.speed_change > 0
        ) {
          customClockRate = item.settings.speed_change;
        }
      }
      normalizedModObjs.push(obj);
    }
  }

  const modSet = new Set(acronyms);
  const buildId = payload.build_id ?? null;
  const legacyScoreId = payload.legacy_score_id ?? null;
  let legacyTotalScore: number | null = null;
  if (typeof payload.legacy_total_score === "number" && payload.legacy_total_score > 0) {
    legacyTotalScore = Math.trunc(payload.legacy_total_score);
  } else if (
    typeof payload.score === "number" &&
    payload.score > 0 &&
    payload.total_score === undefined
  ) {
    legacyTotalScore = Math.trunc(payload.score);
  }

  const urlParsed = parseOsuUrl(url);
  const isLegacyRulesetUrl = urlParsed?.kind === "score" && urlParsed.mode !== undefined;

  const isStable =
    payload.is_classic === true ||
    (buildId === null &&
      (legacyScoreId !== null || modSet.has("CL") || legacyTotalScore !== null)) ||
    (isLegacyRulesetUrl && buildId === null);

  const client: ClientMode = isStable ? "stable" : "lazer";

  const stats =
    payload.statistics && typeof payload.statistics === "object" ? payload.statistics : {};
  const maxStats =
    payload.maximum_statistics && typeof payload.maximum_statistics === "object"
      ? payload.maximum_statistics
      : {};

  const usesModernStats =
    "great" in stats ||
    "ok" in stats ||
    "meh" in stats ||
    "miss" in stats ||
    "perfect" in stats ||
    "good" in stats ||
    "large_tick_hit" in stats ||
    "slider_tail_hit" in stats;

  const n300 = Number(usesModernStats ? stats.great ?? 0 : stats.count_300 ?? 0);
  const n100 = Number(usesModernStats ? stats.ok ?? 0 : stats.count_100 ?? 0);
  const n50 = Number(usesModernStats ? stats.meh ?? 0 : stats.count_50 ?? 0);
  const misses = Number(usesModernStats ? stats.miss ?? 0 : stats.count_miss ?? 0);
  const nGeki = Number(usesModernStats ? stats.perfect ?? 0 : stats.count_geki ?? 0);
  const nKatu = Number(
    usesModernStats
      ? mode === "catch"
        ? stats.small_tick_miss ?? 0
        : stats.good ?? 0
      : stats.count_katu ?? 0
  );

  let sliderEndHits: number | null = null;
  let largeTickHits: number | null = null;
  let smallTickHits: number | null = null;

  if (client === "lazer" && mode === "osu") {
    if (stats.slider_tail_hit !== undefined && stats.slider_tail_hit !== null) {
      sliderEndHits = Number(stats.slider_tail_hit);
    } else if (maxStats.slider_tail_hit !== undefined && maxStats.slider_tail_hit !== null) {
      sliderEndHits = 0;
    }

    if (stats.large_tick_hit !== undefined && stats.large_tick_hit !== null) {
      largeTickHits = Number(stats.large_tick_hit);
    } else if (maxStats.large_tick_hit !== undefined && maxStats.large_tick_hit !== null) {
      largeTickHits = 0;
    }

    if (stats.small_tick_hit !== undefined && stats.small_tick_hit !== null) {
      smallTickHits = Number(stats.small_tick_hit);
    } else if (maxStats.small_tick_hit !== undefined && maxStats.small_tick_hit !== null) {
      smallTickHits = 0;
    }
  }

  const rawAcc = payload.accuracy;
  let accuracy: number | null = null;
  if (typeof rawAcc === "number" && Number.isFinite(rawAcc)) {
    accuracy = rawAcc <= 1.0 ? rawAcc * 100 : rawAcc;
  }

  const displayMods = acronyms.filter((a) => !(client === "stable" && a === "CL"));
  const legacyAllowed = new Set([
    "NM",
    "NF",
    "EZ",
    "TD",
    "HD",
    "HR",
    "SD",
    "DT",
    "RX",
    "HT",
    "NC",
    "FL",
    "SO",
    "PF",
    "CL",
  ]);
  const needsStructuredMods =
    hasCustomSettings || acronyms.some((a) => !legacyAllowed.has(a));

  const userObj = payload.user && typeof payload.user === "object" ? payload.user : {};
  const scoreId = Number(
    payload.id ?? (urlParsed?.kind === "score" ? urlParsed.scoreId : 0)
  );

  const header: BeatmapHeaderInfo = {
    beatmapSetId,
    beatmapId,
    mode,
    title: String(beatmapsetObj.title ?? beatmapObj.title ?? `Beatmap #${beatmapId}`),
    artist: String(beatmapsetObj.artist ?? beatmapObj.artist ?? ""),
    difficultyName: String(beatmapObj.version ?? ""),
    creator: beatmapsetObj.creator ? String(beatmapsetObj.creator) : undefined,
    lastUpdated: beatmapsetObj.last_updated ? String(beatmapsetObj.last_updated) : undefined,
  };

  const score: ParsedScoreContext = {
    scoreId,
    scoreUrl: url,
    player: userObj.username ? String(userObj.username) : null,
    rank: payload.rank ? String(payload.rank) : null,
    client,
    mods: displayMods,
    modsBitmask: bitmaskFromAcronyms(displayMods),
    modsJson: needsStructuredMods ? JSON.stringify(normalizedModObjs) : null,
    clockRate: customClockRate,
    accuracy,
    combo:
      typeof payload.max_combo === "number" && Number.isFinite(payload.max_combo)
        ? Math.trunc(payload.max_combo)
        : null,
    n300,
    n100,
    n50,
    misses,
    nGeki,
    nKatu,
    sliderEndHits,
    largeTickHits,
    smallTickHits,
    legacyTotalScore: client === "stable" ? legacyTotalScore : null,
  };

  return { kind: "score", header, score };
}

/**
 * Extract JSON payload from raw osu.ppy.sh HTML (used both as DOM fallback and in unit tests).
 */
export function extractPageContextFromHtml(html: string, url: string): PageContext | null {
  const urlInfo = parseOsuUrl(url);
  if (!urlInfo) return null;

  if (urlInfo.kind === "beatmapset" || urlInfo.kind === "beatmap") {
    const match = html.match(
      /<script[^>]+id=["']json-beatmapset["'][^>]*>([\s\S]*?)<\/script>/i
    );
    if (match?.[1]) {
      try {
        const jsonData = JSON.parse(match[1].trim());
        const header = buildBeatmapHeaderFromJson(jsonData, urlInfo);
        if (header) return { kind: "beatmap", header };
      } catch {
        // ignore
      }
    }
    return null;
  }

  // Score page HTML: check data-initial-data attributes and json-show/json-score script tags
  const candidates: string[] = [];

  const attrRe = /data-initial-data=(["'])([\s\S]*?)\1/gi;
  let m: RegExpExecArray | null;
  while ((m = attrRe.exec(html)) !== null) {
    candidates.push(decodeHtmlEntities(m[2]));
  }

  const scriptRe =
    /<script[^>]+id=["'](json-show|json-score|json-scores)["'][^>]*>([\s\S]*?)<\/script>/gi;
  while ((m = scriptRe.exec(html)) !== null) {
    candidates.push(m[2].trim());
  }

  for (const raw of candidates) {
    try {
      const parsed = JSON.parse(raw);
      const ctx = parseScorePayload(parsed, url, urlInfo.mode);
      if (ctx) return ctx;
    } catch {
      // continue
    }
  }
  return null;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&quot;/g, '"')
    .replace(/&#34;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}
