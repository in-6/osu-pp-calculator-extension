import {
  buildBeatmapHeaderFromJson,
  parseOsuUrl,
  parseScorePayload,
} from "../shared/pageParser";
import type { PageContext } from "../shared/types";

function parseLiveDom(url: string): PageContext | null {
  const urlInfo = parseOsuUrl(url);
  if (!urlInfo) return null;

  if (urlInfo.kind === "beatmapset" || urlInfo.kind === "beatmap") {
    const scriptEl = document.getElementById("json-beatmapset");
    if (scriptEl?.textContent) {
      try {
        const jsonData = JSON.parse(scriptEl.textContent);
        // Verify DOM matches current beatmapset in case of client-side SPA transition
        if (
          urlInfo.kind === "beatmapset" &&
          jsonData?.id &&
          Number(jsonData.id) !== urlInfo.beatmapSetId
        ) {
          return null;
        }
        const header = buildBeatmapHeaderFromJson(jsonData, urlInfo);
        if (header) return { kind: "beatmap", header };
      } catch {
        return null;
      }
    }
    return null;
  }

  // Score page: check data-initial-data attributes (preferring .js-react--score-page)
  const candidates: string[] = [];
  const scorePageEl = document.querySelector(".js-react--score-page[data-initial-data]");
  if (scorePageEl) {
    const raw = scorePageEl.getAttribute("data-initial-data");
    if (raw) candidates.push(raw);
  }

  document.querySelectorAll("[data-initial-data]").forEach((el) => {
    if (el === scorePageEl) return;
    const raw = el.getAttribute("data-initial-data");
    if (raw) candidates.push(raw);
  });

  for (const sid of ["json-show", "json-score", "json-scores"]) {
    const el = document.getElementById(sid);
    if (el?.textContent) candidates.push(el.textContent);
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

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.action !== "PARSE_OSU_PAGE") {
    return false;
  }
  try {
    const ctx = parseLiveDom(window.location.href);
    if (ctx) {
      sendResponse({ status: "SUCCESS", data: ctx });
    } else {
      sendResponse({ status: "NOT_FOUND" });
    }
  } catch (err) {
    sendResponse({
      status: "ERROR",
      reason: err instanceof Error ? err.message : String(err),
    });
  }
  return true;
});
