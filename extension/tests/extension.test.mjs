import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildSync } from "esbuild";

import {
  initSync,
  BeatmapSession,
  listAlgorithms,
} from "../src/wasm/osu_pp_wasm.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, "../..");
const wasmPath = resolve(__dirname, "../src/wasm/osu_pp_wasm_bg.wasm");
const goldenOsuPath = resolve(
  repoRoot,
  "vendor/rosu-pp-java/src/test/resources/golden/standard.osu"
);

// Initialize WASM synchronously from disk for Node tests
initSync({ module: readFileSync(wasmPath) });

// Transpile shared TS parser in memory so we can test real pageParser.ts directly in Node
const parserBundle = buildSync({
  entryPoints: [resolve(__dirname, "../src/shared/pageParser.ts")],
  bundle: true,
  write: false,
  format: "esm",
  platform: "neutral",
});
const parserUrl = `data:text/javascript;base64,${Buffer.from(
  parserBundle.outputFiles[0].contents
).toString("base64")}`;
const pageParser = await import(parserUrl);

const mathBundle = buildSync({
  entryPoints: [resolve(__dirname, "../src/shared/osuMath.ts")],
  bundle: true,
  write: false,
  format: "esm",
  platform: "neutral",
});
const mathUrl = `data:text/javascript;base64,${Buffer.from(
  mathBundle.outputFiles[0].contents
).toString("base64")}`;
const osuMath = await import(mathUrl);

const i18nBundle = buildSync({
  entryPoints: [resolve(__dirname, "../src/shared/i18n.ts")],
  bundle: true,
  write: false,
  format: "esm",
  platform: "neutral",
});
const i18nUrl = `data:text/javascript;base64,${Buffer.from(
  i18nBundle.outputFiles[0].contents
).toString("base64")}`;
const i18n = await import(i18nUrl);

test("WASM exposes all 5 pinned algorithms with REWORK_20260706 default", () => {
  const algos = listAlgorithms();
  assert.equal(algos.length, 5);
  assert.equal(algos[0].name, "REWORK_20260706");
  assert.equal(algos[0].id, 20260706);
  assert.equal(algos[0].isDefault, true);
  assert.equal(algos[0].supportsReadingSkill, true);
  assert.equal(algos[0].supportsLegacyTotalScore, true);

  const r202510 = algos.find((a) => a.name === "REWORK_202510");
  assert.ok(r202510);
  assert.equal(r202510.supportsLegacyTotalScore, true);
  assert.equal(r202510.supportsReadingSkill, false);

  const precsr = algos.find((a) => a.name === "PRECSR_202210");
  assert.ok(precsr);
  assert.equal(precsr.supportsLazerSliderAccuracy, false);
  assert.equal(precsr.supportsLegacyTotalScore, false);
});

test("BeatmapSession computes all 5 algorithms, Lazer/Stable, ClockRate, Legacy Score, ModsJson fallback, and 4 modes", () => {
  const osuBytes = new Uint8Array(readFileSync(goldenOsuPath));
  const session = new BeatmapSession(osuBytes);

  try {
    const info = session.baseInfo("osu");
    assert.equal(info.mode, "osu");
    assert.ok(info.bpm > 0);
    assert.ok(info.nObjects > 0);

    // Every algorithm succeeds even when Legacy Score + modsJson + CL bit are passed
    const algos = listAlgorithms();
    const results = new Map();
    const modsJsonCustom = JSON.stringify([
      { acronym: "HD" },
      { acronym: "DT", settings: { speed_change: 1.25 } },
    ]);

    for (const algo of algos) {
      const perf = session.calculatePerformance({
        algorithmId: algo.id,
        mode: "osu",
        client: "stable",
        mods: 8 | 64 | (1 << 29), // HD + DT + CL
        modsJson: modsJsonCustom,
        clockRate: 1.25,
        accuracy: 98.5,
        misses: 1,
        legacyTotalScore: 1000000,
      });
      assert.ok(perf.pp > 0, `${algo.name} pp must be > 0`);
      assert.ok(perf.difficulty.stars > 0);
      assert.ok(perf.difficulty.cs > 0);
      assert.ok(Math.abs(perf.difficulty.clockRate - 1.25) < 1e-6);
      results.set(algo.name, perf);
    }

    assert.ok(results.get("REWORK_20260706").ppReading !== null);
    assert.ok(results.get("REWORK_20260706").difficulty.reading !== null);

    // Custom Clock Rate 1.25x changes BPM & PP relative to 1.0x
    const nmPerf = session.calculatePerformance({
      algorithmId: 20260706,
      mode: "osu",
      client: "lazer",
      mods: 0,
      accuracy: 99.0,
      misses: 0,
    });
    const ratePerf = session.calculatePerformance({
      algorithmId: 20260706,
      mode: "osu",
      client: "lazer",
      mods: 64,
      clockRate: 1.25,
      accuracy: 99.0,
      misses: 0,
    });
    assert.ok(Math.abs(ratePerf.difficulty.clockRate - 1.25) < 1e-6);
    assert.ok(ratePerf.difficulty.bpm > nmPerf.difficulty.bpm);
    assert.ok(ratePerf.pp > nmPerf.pp);

    // Other 3 modes (Taiko / Catch / Mania)
    for (const mode of ["taiko", "catch", "mania"]) {
      const p = session.calculatePerformance({
        algorithmId: 20260706,
        mode,
        client: "stable",
        mods: 0,
        accuracy: 98.0,
        misses: 0,
      });
      assert.equal(p.mode, mode);
      assert.ok(p.pp > 0, `mode ${mode} pp should be > 0`);
    }
  } finally {
    session.free();
  }
});

test("pageParser parses beatmapset pages, modern Lazer score pages, and legacy Stable score pages", () => {
  // 1. Beatmapset URL & HTML
  const beatmapHtml = `
    <html><body>
      <script id="json-beatmapset" type="application/json">
        {"id":1,"title":"DISCO PRINCE","artist":"Kenji Ninuma","creator":"peppy","last_updated":"2020-01-01T00:00:00Z","beatmaps":[{"id":75,"version":"Normal","mode":"osu"}]}
      </script>
    </body></html>
  `;
  const mapCtx = pageParser.extractPageContextFromHtml(
    beatmapHtml,
    "https://osu.ppy.sh/beatmapsets/1#osu/75"
  );
  assert.equal(mapCtx.kind, "beatmap");
  assert.equal(mapCtx.header.beatmapId, 75);
  assert.equal(mapCtx.header.beatmapSetId, 1);
  assert.equal(mapCtx.header.mode, "osu");
  assert.equal(mapCtx.header.difficultyName, "Normal");

  // 2. Modern Lazer Score page HTML with custom DT rate + slider stats
  const lazerScorePayload = {
    score: {
      id: 2616751746,
      beatmap_id: 75,
      ruleset_id: 0,
      build_id: 7123,
      accuracy: 0.9855,
      max_combo: 220,
      rank: "S",
      user: { username: "LazerTester" },
      beatmap: { id: 75, beatmapset_id: 1, version: "Normal", mode: "osu" },
      beatmapset: { id: 1, title: "DISCO PRINCE", artist: "Kenji Ninuma", creator: "peppy" },
      mods: [{ acronym: "HD" }, { acronym: "DT", settings: { speed_change: 1.25 } }],
      statistics: {
        great: 150,
        ok: 5,
        meh: 0,
        miss: 1,
        large_tick_hit: 18,
        slider_tail_hit: 32,
      },
      maximum_statistics: { large_tick_hit: 20, slider_tail_hit: 35 },
    },
  };
  const lazerHtml = `<div class="js-react--score-page" data-initial-data='${JSON.stringify(
    lazerScorePayload
  )}'></div>`;
  const lazerCtx = pageParser.extractPageContextFromHtml(
    lazerHtml,
    "https://osu.ppy.sh/scores/2616751746"
  );
  assert.equal(lazerCtx.kind, "score");
  assert.equal(lazerCtx.score.client, "lazer");
  assert.equal(lazerCtx.score.player, "LazerTester");
  assert.equal(lazerCtx.score.clockRate, 1.25);
  assert.equal(lazerCtx.score.sliderEndHits, 32);
  assert.equal(lazerCtx.score.largeTickHits, 18);
  assert.equal(lazerCtx.score.legacyTotalScore, null);
  assert.ok(lazerCtx.score.modsJson);

  // 3. Legacy Stable Score page HTML with CL mod + legacy_total_score
  const stableScorePayload = {
    score: {
      id: 4567890123,
      beatmap_id: 75,
      ruleset_id: 0,
      build_id: null,
      legacy_score_id: 4567890123,
      legacy_total_score: 9876543,
      accuracy: 0.9912,
      max_combo: 210,
      rank: "SH",
      user: { username: "StableTester" },
      beatmap: { id: 75, beatmapset_id: 1, version: "Normal", mode: "osu" },
      beatmapset: { id: 1, title: "DISCO PRINCE", artist: "Kenji Ninuma" },
      mods: [{ acronym: "HD" }, { acronym: "HR" }, { acronym: "CL" }],
      statistics: { count_300: 155, count_100: 2, count_50: 0, count_miss: 0 },
    },
  };
  const stableHtml = `<script id="json-show" type="application/json">${JSON.stringify(
    stableScorePayload
  )}</script>`;
  const stableCtx = pageParser.extractPageContextFromHtml(
    stableHtml,
    "https://osu.ppy.sh/scores/osu/4567890123"
  );
  assert.equal(stableCtx.kind, "score");
  assert.equal(stableCtx.score.client, "stable");
  assert.equal(stableCtx.score.legacyTotalScore, 9876543);
  assert.deepEqual(stableCtx.score.mods, ["HD", "HR"]);
  assert.equal(stableCtx.score.n300, 155);
  assert.equal(stableCtx.score.n100, 2);
});

test("generateOsuHitResultsFromAccuracy avoids spurious 50s on Stable and Lazer", () => {
  // Stable 549-object beatmap (matches uyuyu case): 98% FC -> 533/16/0, 95% FC -> 508/41/0
  const stable98 = osuMath.generateOsuHitResultsFromAccuracy({
    accuracyPercent: 98,
    totalObjects: 549,
    misses: 0,
    useLazerSliderAcc: false,
    nSliders: 103,
    nLargeTicks: 7,
  });
  assert.deepEqual(stable98, { n300: 533, n100: 16, n50: 0, misses: 0 });

  const stable95 = osuMath.generateOsuHitResultsFromAccuracy({
    accuracyPercent: 95,
    totalObjects: 549,
    misses: 0,
    useLazerSliderAcc: false,
    nSliders: 103,
    nLargeTicks: 7,
  });
  assert.deepEqual(stable95, { n300: 508, n100: 41, n50: 0, misses: 0 });

  // Lazer 549-object beatmap with 103 sliders + 7 large ticks: 98% FC -> 531/18/0 (~98.004%)
  const lazer98 = osuMath.generateOsuHitResultsFromAccuracy({
    accuracyPercent: 98,
    totalObjects: 549,
    misses: 0,
    useLazerSliderAcc: true,
    nSliders: 103,
    nLargeTicks: 7,
  });
  assert.deepEqual(lazer98, { n300: 531, n100: 18, n50: 0, misses: 0 });

  // Very low accuracy (<33.33%) falls back to 50s only when 100s alone cannot reach it
  const low25 = osuMath.generateOsuHitResultsFromAccuracy({
    accuracyPercent: 25,
    totalObjects: 100,
    misses: 0,
    useLazerSliderAcc: false,
    nSliders: 0,
    nLargeTicks: 0,
  });
  assert.deepEqual(low25, { n300: 0, n100: 50, n50: 50, misses: 0 });

  // Verify on golden map under REWORK_20260706 that generated 98% FC > 97.9% FC (zero 50s)
  const osuBytes = new Uint8Array(readFileSync(goldenOsuPath));
  const session = new BeatmapSession(osuBytes);
  try {
    const diff = session.calculateDifficulty({
      algorithmId: 20260706,
      mode: "osu",
      client: "stable",
      mods: 8 | 16,
    });
    const hits98 = osuMath.generateOsuHitResultsFromAccuracy({
      accuracyPercent: 98,
      totalObjects: diff.nObjects,
      misses: 0,
      useLazerSliderAcc: false,
      nSliders: diff.nSliders,
      nLargeTicks: diff.nLargeTicks,
    });
    const hits979 = osuMath.generateOsuHitResultsFromAccuracy({
      accuracyPercent: 97.9,
      totalObjects: diff.nObjects,
      misses: 0,
      useLazerSliderAcc: false,
      nSliders: diff.nSliders,
      nLargeTicks: diff.nLargeTicks,
    });
    assert.equal(hits98.n50, 0);
    assert.equal(hits979.n50, 0);

    const pp98 = session.calculatePerformance({
      algorithmId: 20260706,
      mode: "osu",
      client: "stable",
      mods: 8 | 16,
      ...hits98,
      combo: diff.maxCombo,
    }).pp;
    const pp979 = session.calculatePerformance({
      algorithmId: 20260706,
      mode: "osu",
      client: "stable",
      mods: 8 | 16,
      ...hits979,
      combo: diff.maxCombo,
    }).pp;
    assert.ok(pp98 > pp979, `98% FC (${pp98}) must exceed 97.9% FC (${pp979})`);
  } finally {
    session.free();
  }
});

test("i18n resolves zh/en/auto cleanly and exposes complete bilingual messages", () => {
  assert.equal(i18n.resolveLanguage("zh", "en-US"), "zh");
  assert.equal(i18n.resolveLanguage("en", "zh-CN"), "en");
  assert.equal(i18n.resolveLanguage("auto", "zh-CN"), "zh");
  assert.equal(i18n.resolveLanguage("auto", "zh-TW"), "zh");
  assert.equal(i18n.resolveLanguage("auto", "en-US"), "en");
  assert.equal(i18n.resolveLanguage("auto", "ja-JP"), "en");

  const zh = i18n.getMessages("zh");
  const en = i18n.getMessages("en");
  assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort());
  assert.equal(zh.loadingMessages.length, 3);
  assert.equal(en.loadingMessages.length, 3);
  assert.ok(en.loadingMessages.every((s) => typeof s === "string" && s.length > 0));
  assert.ok(zh.refreshBeatmapTooltip.length > 0);
  assert.ok(en.refreshBeatmapTooltip.length > 0);
  assert.ok(en.algorithmVersion.length > 0);
  assert.ok(en.quickPPTableTitle.length > 0);
});

test("Built MV3 dist bundle contains all required extension files and valid CSP/asset refs", () => {
  const distDir = resolve(__dirname, "../dist");
  const required = [
    "manifest.json",
    "popup.html",
    "options.html",
    "background.js",
    "content.js",
    "assets/icons/icon_128.png",
    "assets/bg-pattern.png",
    "assets/mods/DT.png",
    "assets/grades/SS.png",
    "assets/hits/osu-300.png",
    "assets/fonts/exo2-400.woff2",
  ];
  for (const rel of required) {
    assert.ok(existsSync(resolve(distDir, rel)), `Missing dist/${rel}`);
  }

  const manifest = JSON.parse(readFileSync(resolve(distDir, "manifest.json"), "utf8"));
  assert.equal(manifest.manifest_version, 3);
  assert.ok(manifest.content_security_policy.extension_pages.includes("'wasm-unsafe-eval'"));
});
