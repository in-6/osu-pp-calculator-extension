import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import type { BeatmapCalcSession } from "../../engine/wasmClient";
import { useI18n } from "../../shared/i18nContext";
import {
  bitmaskFromMods,
  modKeysFromAcronyms,
  SPEED_MODS,
  toggleModKey,
  type ModKey,
} from "../../shared/mods";
import {
  calculateGradeOsuFromHits,
  calculateGradeOsuFromSimple,
  calculateOsuAccuracyPercent,
  formatAcc,
  formatBpm,
  formatPP,
  formatStat,
  generateOsuHitResultsFromAccuracy,
  getGradeIconPath,
} from "../../shared/osuMath";
import type {
  AlgorithmInfo,
  BeatmapInfoDto,
  CalcRequest,
  ClientMode,
  ParsedScoreContext,
  PerfLayoutMode,
} from "../../shared/types";
import { ModButton } from "./ModButton";
import { NumberStepper } from "./NumberStepper";
import { QuickPPTable } from "./QuickPPTable";
import { ScoreBanner } from "./ScoreBanner";
import { SliderField } from "./SliderField";
import { StarBadge } from "./StarBadge";
import { Tooltip } from "./Tooltip";

interface OsuCalculatorProps {
  session: BeatmapCalcSession;
  baseInfo: BeatmapInfoDto;
  algorithm: AlgorithmInfo;
  defaultClient: ClientMode;
  defaultPerfMode: PerfLayoutMode;
  showQuickTable: boolean;
  onClientPersist: (client: ClientMode) => void;
  onPerfModePersist: (mode: PerfLayoutMode) => void;
  onQuickTableToggle: (open: boolean) => void;
  score?: ParsedScoreContext;
}

const OSU_MOD_ROW_1: ModKey[] = ["HIDDEN", "HARD_ROCK", "DOUBLE_TIME", "FLASH_LIGHT", "NO_FAIL"];
const OSU_MOD_ROW_2: ModKey[] = ["EASY", "HALF_TIME", "SPUN_OUT", "TOUCH_DEVICE", "RELAX"];

export function OsuCalculator({
  session,
  baseInfo,
  algorithm,
  defaultClient,
  defaultPerfMode,
  showQuickTable,
  onClientPersist,
  onPerfModePersist,
  onQuickTableToggle,
  score,
}: OsuCalculatorProps) {
  const { t } = useI18n();
  const totalJudgements =
    baseInfo.nCircles + baseInfo.nSliders + baseInfo.nSpinners || baseInfo.nObjects;

  const [client, setClient] = useState<ClientMode>(score ? score.client : defaultClient);
  const [mods, setMods] = useState<ModKey[]>(() =>
    score ? modKeysFromAcronyms(score.mods) : []
  );
  const [scoreModsJson, setScoreModsJson] = useState<string | null>(
    () => score?.modsJson ?? null
  );
  const [customClockRate, setCustomClockRate] = useState<number | undefined>(
    () => score?.clockRate ?? undefined
  );
  const [perfMode, setPerfMode] = useState<PerfLayoutMode>(() =>
    score ? "advanced" : defaultPerfMode
  );
  const [scoreModified, setScoreModified] = useState(false);

  const diff = useMemo(() => {
    const req: CalcRequest = {
      algorithmId: algorithm.id,
      mode: "osu",
      client,
      mods: bitmaskFromMods(mods),
      modsJson: scoreModsJson,
      clockRate: customClockRate ?? null,
    };
    return session.calculateDifficulty(req);
  }, [session, algorithm.id, client, mods, scoreModsJson, customClockRate]);

  const maxCombo = diff.maxCombo || 0;
  const maxSliders = diff.nSliders ?? baseInfo.nSliders ?? 0;
  const maxLargeTicks = diff.nLargeTicks ?? baseInfo.nLargeTicks ?? 0;

  // Simple mode state
  const [simpleCombo, setSimpleCombo] = useState<number>(() =>
    score?.combo != null ? Math.min(score.combo, maxCombo) : maxCombo
  );
  const [simpleAcc, setSimpleAcc] = useState<number>(() =>
    score?.accuracy != null ? Math.round(score.accuracy * 100) / 100 : 100
  );
  const [simpleMisses, setSimpleMisses] = useState<number>(() => score?.misses ?? 0);

  // Advanced mode state
  const [advCombo, setAdvCombo] = useState<number>(() =>
    score?.combo != null ? Math.min(score.combo, maxCombo) : maxCombo
  );
  const [adv100, setAdv100] = useState<number>(() => score?.n100 ?? 0);
  const [adv50, setAdv50] = useState<number>(() => score?.n50 ?? 0);
  const [advMisses, setAdvMisses] = useState<number>(() => score?.misses ?? 0);
  const [advSliderEnds, setAdvSliderEnds] = useState<number>(() =>
    score?.sliderEndHits != null ? Math.min(score.sliderEndHits, maxSliders) : maxSliders
  );
  const [advSliderTicks, setAdvSliderTicks] = useState<number>(() =>
    score?.largeTickHits != null ? Math.min(score.largeTickHits, maxLargeTicks) : maxLargeTicks
  );
  const [legacyScoreStr, setLegacyScoreStr] = useState<string>(() =>
    score?.legacyTotalScore ? String(score.legacyTotalScore) : ""
  );

  // Reset customClockRate when toggling DT/HT
  const prevSpeedRef = useRef<string>(
    mods.filter((m) => SPEED_MODS.includes(m)).sort().join(",")
  );
  useEffect(() => {
    const cur = mods.filter((m) => SPEED_MODS.includes(m)).sort().join(",");
    if (cur !== prevSpeedRef.current) {
      prevSpeedRef.current = cur;
      setCustomClockRate(undefined);
    }
  }, [mods]);

  useEffect(() => {
    setSimpleCombo((prev) => Math.min(prev, maxCombo));
    setAdvCombo((prev) => Math.min(prev, maxCombo));
  }, [maxCombo]);

  const handleToggleMod = (mod: ModKey) => {
    setScoreModsJson(null);
    setMods((prev) => toggleModKey(prev, mod));
    if (score) setScoreModified(true);
  };

  const handleClockRateChange = (val: number) => {
    setScoreModsJson(null);
    setCustomClockRate(Math.round(val * 100) / 100);
    if (score) setScoreModified(true);
  };

  const handleClientSelect = (next: ClientMode) => {
    if (next === client) return;
    setClient(next);
    if (score) {
      setScoreModified(true);
    } else {
      onClientPersist(next);
    }
  };

  const handlePerfModeSelect = (next: PerfLayoutMode) => {
    if (next === perfMode) return;
    setPerfMode(next);
    onPerfModePersist(next);
  };

  const updateAdvCount = (field: "100" | "50" | "miss", rawVal: number) => {
    const val = Math.max(0, Math.round(rawVal));
    const otherSum =
      (field === "100" ? 0 : adv100) +
      (field === "50" ? 0 : adv50) +
      (field === "miss" ? 0 : advMisses);
    const clamped = Math.min(val, Math.max(0, totalJudgements - otherSum));
    if (field === "100") setAdv100(clamped);
    if (field === "50") setAdv50(clamped);
    if (field === "miss") setAdvMisses(clamped);
    if (score) setScoreModified(true);
  };

  const adv300 = Math.max(0, totalJudgements - adv100 - adv50 - advMisses);

  const resetToScoreOrFc = useCallback(() => {
    if (score) {
      setClient(score.client);
      setMods(modKeysFromAcronyms(score.mods));
      setScoreModsJson(score.modsJson);
      setCustomClockRate(score.clockRate ?? undefined);
      setPerfMode("advanced");
      setSimpleCombo(score.combo != null ? Math.min(score.combo, maxCombo) : maxCombo);
      setSimpleAcc(score.accuracy != null ? Math.round(score.accuracy * 100) / 100 : 100);
      setSimpleMisses(score.misses);
      setAdvCombo(score.combo != null ? Math.min(score.combo, maxCombo) : maxCombo);
      setAdv100(score.n100);
      setAdv50(score.n50);
      setAdvMisses(score.misses);
      setAdvSliderEnds(
        score.sliderEndHits != null ? Math.min(score.sliderEndHits, maxSliders) : maxSliders
      );
      setAdvSliderTicks(
        score.largeTickHits != null ? Math.min(score.largeTickHits, maxLargeTicks) : maxLargeTicks
      );
      setLegacyScoreStr(score.legacyTotalScore ? String(score.legacyTotalScore) : "");
      setScoreModified(false);
    } else {
      setSimpleCombo(maxCombo);
      setSimpleAcc(100);
      setSimpleMisses(0);
      setAdvCombo(maxCombo);
      setAdv100(0);
      setAdv50(0);
      setAdvMisses(0);
      setAdvSliderEnds(maxSliders);
      setAdvSliderTicks(maxLargeTicks);
      setLegacyScoreStr("");
    }
  }, [score, maxCombo, maxSliders, maxLargeTicks]);

  const parsedLegacyScore = useMemo(() => {
    const cleaned = legacyScoreStr.replace(/[,_\s]/g, "").trim();
    if (!cleaned) return null;
    const n = Number(cleaned);
    return Number.isFinite(n) && n > 0 ? Math.trunc(n) : null;
  }, [legacyScoreStr]);

  const baseCalcReq = useMemo<CalcRequest>(
    () => ({
      algorithmId: algorithm.id,
      mode: "osu",
      client,
      mods: bitmaskFromMods(mods),
      modsJson: scoreModsJson,
      clockRate: customClockRate ?? null,
    }),
    [algorithm.id, client, mods, scoreModsJson, customClockRate]
  );

  const { perf, ifFcPerf, showCsrWarning, displayAcc, gradeIcon } = useMemo(() => {
    if (perfMode === "simple") {
      const useLazerSliderAcc =
        client === "lazer" && algorithm.supportsLazerSliderAccuracy;
      const simpleHits = generateOsuHitResultsFromAccuracy({
        accuracyPercent: simpleAcc,
        totalObjects: totalJudgements,
        misses: simpleMisses,
        useLazerSliderAcc,
        nSliders: maxSliders,
        nLargeTicks: maxLargeTicks,
      });

      const p = session.calculatePerformance({
        ...baseCalcReq,
        n300: simpleHits.n300,
        n100: simpleHits.n100,
        n50: simpleHits.n50,
        misses: simpleHits.misses,
        combo: simpleCombo,
      });

      const isNotFc = simpleMisses > 0 || simpleCombo < maxCombo;
      const fcHits = isNotFc
        ? generateOsuHitResultsFromAccuracy({
            accuracyPercent: simpleAcc,
            totalObjects: totalJudgements,
            misses: 0,
            useLazerSliderAcc,
            nSliders: maxSliders,
            nLargeTicks: maxLargeTicks,
          })
        : null;
      const fc = fcHits
        ? session.calculatePerformance({
            ...baseCalcReq,
            n300: fcHits.n300,
            n100: fcHits.n100,
            n50: fcHits.n50,
            misses: 0,
            combo: maxCombo,
          })
        : null;

      let csrWarn = false;
      if (maxCombo > 20) {
        const atMax = session.calculatePerformance({
          ...baseCalcReq,
          n300: simpleHits.n300,
          n100: simpleHits.n100,
          n50: simpleHits.n50,
          misses: simpleHits.misses,
          combo: maxCombo,
        }).pp;
        const atHalf = session.calculatePerformance({
          ...baseCalcReq,
          n300: simpleHits.n300,
          n100: simpleHits.n100,
          n50: simpleHits.n50,
          misses: simpleHits.misses,
          combo: Math.floor(maxCombo / 2),
        }).pp;
        csrWarn = Math.abs(atMax - atHalf) < 0.1;
      }

      const grade = calculateGradeOsuFromSimple({ accPercent: simpleAcc, misses: simpleMisses });
      return {
        perf: p,
        ifFcPerf: fc,
        showCsrWarning: csrWarn,
        displayAcc: simpleAcc,
        gradeIcon: getGradeIconPath(grade, mods),
      };
    }

    const p = session.calculatePerformance({
      ...baseCalcReq,
      n300: adv300,
      n100: adv100,
      n50: adv50,
      misses: advMisses,
      combo: advCombo,
      sliderEndHits: client === "lazer" ? advSliderEnds : null,
      largeTickHits: client === "lazer" ? advSliderTicks : null,
      legacyTotalScore: client === "stable" ? parsedLegacyScore : null,
    });

    const acc = calculateOsuAccuracyPercent({
      client: algorithm.supportsLazerSliderAccuracy ? client : "stable",
      n300: adv300,
      n100: adv100,
      n50: adv50,
      misses: advMisses,
      sliderEnds: advSliderEnds,
      maxSliders,
      sliderTicks: advSliderTicks,
      maxLargeTicks,
    });

    const hasSliderDrop =
      client === "lazer" &&
      algorithm.supportsLazerSliderAccuracy &&
      (advSliderEnds < maxSliders || advSliderTicks < maxLargeTicks);
    const isNotFc =
      advMisses > 0 ||
      advCombo < maxCombo ||
      (client === "stable" && parsedLegacyScore !== null) ||
      hasSliderDrop;

    const fc = isNotFc
      ? session.calculatePerformance({
          ...baseCalcReq,
          n300: adv300 + advMisses,
          n100: adv100,
          n50: adv50,
          misses: 0,
          combo: maxCombo,
          sliderEndHits: client === "lazer" ? maxSliders : null,
          largeTickHits: client === "lazer" ? maxLargeTicks : null,
          legacyTotalScore: null,
        })
      : null;

    let csrWarn = false;
    if (maxCombo > 20) {
      const atMax = session.calculatePerformance({
        ...baseCalcReq,
        n300: adv300,
        n100: adv100,
        n50: adv50,
        misses: advMisses,
        combo: maxCombo,
        sliderEndHits: client === "lazer" ? advSliderEnds : null,
        largeTickHits: client === "lazer" ? advSliderTicks : null,
        legacyTotalScore: client === "stable" ? parsedLegacyScore : null,
      }).pp;
      const atHalf = session.calculatePerformance({
        ...baseCalcReq,
        n300: adv300,
        n100: adv100,
        n50: adv50,
        misses: advMisses,
        combo: Math.floor(maxCombo / 2),
        sliderEndHits: client === "lazer" ? advSliderEnds : null,
        largeTickHits: client === "lazer" ? advSliderTicks : null,
        legacyTotalScore: client === "stable" ? parsedLegacyScore : null,
      }).pp;
      csrWarn = Math.abs(atMax - atHalf) < 0.1;
    }

    const grade = calculateGradeOsuFromHits({
      n300: adv300,
      n100: adv100,
      n50: adv50,
      misses: advMisses,
      client: algorithm.supportsLazerSliderAccuracy ? client : "stable",
      accPercent: acc,
    });

    return {
      perf: p,
      ifFcPerf: fc,
      showCsrWarning: csrWarn,
      displayAcc: acc,
      gradeIcon: getGradeIconPath(grade, mods),
    };
  }, [
    perfMode,
    session,
    baseCalcReq,
    simpleAcc,
    simpleCombo,
    simpleMisses,
    totalJudgements,
    maxCombo,
    mods,
    adv300,
    adv100,
    adv50,
    advMisses,
    advCombo,
    advSliderEnds,
    advSliderTicks,
    maxSliders,
    maxLargeTicks,
    client,
    parsedLegacyScore,
    algorithm.supportsLazerSliderAccuracy,
  ]);

  const effectiveClockRate = customClockRate ?? diff.clockRate ?? 1.0;
  const showFL = mods.includes("FLASH_LIGHT");
  const lazerSlidersActive = client === "lazer" && algorithm.supportsLazerSliderAccuracy;
  const legacyScoreActive = client === "stable" && algorithm.supportsLegacyTotalScore;

  const ppBreakdown = [
    perf.ppAim != null ? { label: "Aim", value: perf.ppAim, cls: "color-aim" } : null,
    perf.ppSpeed != null ? { label: "Speed", value: perf.ppSpeed, cls: "color-speed" } : null,
    perf.ppAccuracy != null ? { label: "Acc", value: perf.ppAccuracy, cls: "color-acc" } : null,
    perf.ppReading != null && perf.ppReading > 0
      ? { label: "Reading", value: perf.ppReading, cls: "color-reading" }
      : null,
    showFL && perf.ppFlashlight != null && perf.ppFlashlight > 0
      ? { label: "FL", value: perf.ppFlashlight, cls: "color-flashlight" }
      : null,
  ].filter(Boolean) as { label: string; value: number; cls: string }[];

  const showWysi = Math.floor(perf.pp) === 727;

  return (
    <div className="flex flex-col gap-2">
      {score && (
        <ScoreBanner
          score={score}
          modified={scoreModified}
          onResetToScore={resetToScoreOrFc}
        />
      )}

      {/* Difficulty Card */}
      <section className="osu-card px-3.5 py-2 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-[17px] font-bold text-white leading-none">Difficulty</span>
            {!algorithm.supportsLazerSliderAccuracy && (
              <span className="text-xs text-neutral-300">(Pre-CSR)</span>
            )}
          </div>

          {/* Interactive Segmented Control: Lazer / Stable */}
          <div
            role="group"
            aria-label={t.ariaClientRules}
            className="inline-flex rounded-md bg-black/35 p-0.5 border border-white/10 text-[13px] font-semibold"
          >
            {(
              [
                { id: "lazer", label: "Lazer" },
                { id: "stable", label: "Stable" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleClientSelect(opt.id)}
                className={`rounded px-2.5 py-0.5 transition cursor-pointer ${
                  client === opt.id
                    ? "bg-sky-500/30 text-sky-200 shadow-sm"
                    : "text-neutral-400 hover:text-neutral-200"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-stretch gap-3">
          {/* Left: Mods + Clock Rate */}
          <div className="flex-1 flex flex-col justify-between gap-2 min-w-0">
            <div className="flex flex-col gap-1">
              <div className="grid grid-cols-5 gap-1 justify-items-center">
                {OSU_MOD_ROW_1.map((m) => (
                  <ModButton
                    key={m}
                    mod={m}
                    size="md"
                    active={mods.includes(m)}
                    onClick={() => handleToggleMod(m)}
                  />
                ))}
              </div>
              <div className="grid grid-cols-5 gap-1 justify-items-center">
                {OSU_MOD_ROW_2.map((m) => (
                  <ModButton
                    key={m}
                    mod={m}
                    size="md"
                    active={mods.includes(m)}
                    onClick={() => handleToggleMod(m)}
                  />
                ))}
              </div>
            </div>

            <div className="pt-0.5">
              <SliderField
                label={
                  <span className="flex items-center gap-1">
                    <span>Clock Rate</span>
                    {customClockRate !== undefined && (
                      <button
                        type="button"
                        onClick={() => setCustomClockRate(undefined)}
                        className="text-sky-300 hover:text-white transition"
                        title={t.resetClockRateTitle}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </span>
                }
                value={effectiveClockRate}
                min={0.5}
                max={2.0}
                step={0.01}
                suffix="x"
                inputWidthClass="w-[88px]"
                formatValue={(v) => v.toFixed(2)}
                extraRight={
                  <span className="text-[13px] text-neutral-300/90">
                    {formatBpm(diff.bpm)} BPM
                  </span>
                }
                onChange={handleClockRateChange}
              />
            </div>
          </div>

          {/* Right: Large readable AR/OD/CS/HP + Official Star Rating Badge */}
          <div className="w-[108px] shrink-0 flex flex-col justify-between items-end border-l border-white/10 pl-3">
            <div className="w-full flex flex-col gap-0.5 text-[16px] leading-snug tabular-nums">
              {[
                { label: "AR", val: diff.ar },
                { label: "OD", val: diff.od },
                { label: "CS", val: diff.cs },
                { label: "HP", val: diff.hp },
              ].map((s) => (
                <div key={s.label} className="flex items-center justify-between">
                  <span className="font-sans text-neutral-300/80 font-normal">{s.label}</span>
                  <span className="font-sans font-semibold text-white">{formatStat(s.val)}</span>
                </div>
              ))}
            </div>
            <div className="pt-2 w-full flex justify-end">
              <StarBadge diff={diff} showFL={showFL} />
            </div>
          </div>
        </div>
      </section>

      {/* Performance Card */}
      <section className="osu-card px-3.5 py-2 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-[17px] font-bold text-white leading-none">Performance</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={resetToScoreOrFc}
              title={score ? t.resetToScoreTitle : t.resetToFcTitle}
              className="rounded p-1 text-neutral-300 hover:bg-white/10 hover:text-white transition"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <div className="inline-flex rounded-md bg-black/35 p-0.5 border border-white/10 text-[13px] font-semibold">
              {(["simple", "advanced"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handlePerfModeSelect(m)}
                  className={`rounded px-2.5 py-0.5 transition cursor-pointer ${
                    perfMode === m
                      ? "bg-sky-500/30 text-sky-200 shadow-sm"
                      : "text-neutral-400 hover:text-neutral-200"
                  }`}
                >
                  {m === "simple" ? "Simple" : "Advanced"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Inputs */}
        {perfMode === "simple" ? (
          <div className="flex flex-col gap-2">
            <SliderField
              label={
                <span className="flex items-center gap-1.5">
                  <span>Combo</span>
                  {showCsrWarning && (
                    <Tooltip
                      align="left"
                      content={t.csrComboWarnSimple}
                    >
                      <AlertTriangle className="h-4 w-4 text-amber-300 cursor-help" />
                    </Tooltip>
                  )}
                </span>
              }
              value={simpleCombo}
              min={0}
              max={maxCombo}
              step={1}
              suffix="x"
              inputWidthClass="w-[114px]"
              onChange={(v) => {
                setSimpleCombo(v);
                if (score) setScoreModified(true);
              }}
            />

            <SliderField
              label="Accuracy"
              value={simpleAcc}
              min={0}
              sliderMin={70}
              max={100}
              step={0.1}
              suffix="%"
              inputWidthClass="w-[114px]"
              formatValue={(v) => v.toFixed(2)}
              onChange={(v) => {
                setSimpleAcc(v);
                if (score) setScoreModified(true);
              }}
            />

            <SliderField
              label="Misses"
              value={simpleMisses}
              min={0}
              max={totalJudgements}
              step={1}
              inputWidthClass="w-[114px]"
              hideSlider
              onChange={(v) => {
                setSimpleMisses(v);
                if (score) setScoreModified(true);
              }}
            />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 items-start">
            {/* Left column: direct numeric steppers for 300 / 100 / 50 / Miss / Legacy Score */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2 text-[14px]">
                <span className="flex items-center gap-1.5 text-neutral-400 font-medium">
                  <img src="./assets/hits/osu-300.png" alt="300" className="h-4" />
                  <span>300s</span>
                </span>
                <Tooltip content={t.auto300Tooltip} align="right">
                  <NumberStepper
                    value={adv300}
                    min={0}
                    max={totalJudgements}
                    disabled
                    widthClass="w-[90px]"
                  />
                </Tooltip>
              </div>

              <div className="flex items-center justify-between gap-2 text-[14px]">
                <span className="flex items-center gap-1.5 text-neutral-100 font-medium">
                  <img src="./assets/hits/osu-100.png" alt="100" className="h-4" />
                  <span>100s</span>
                </span>
                <NumberStepper
                  value={adv100}
                  min={0}
                  max={adv300 + adv100}
                  widthClass="w-[90px]"
                  onChange={(v) => updateAdvCount("100", v)}
                />
              </div>

              <div className="flex items-center justify-between gap-2 text-[14px]">
                <span className="flex items-center gap-1.5 text-neutral-100 font-medium">
                  <img src="./assets/hits/osu-50.png" alt="50" className="h-4" />
                  <span>50s</span>
                </span>
                <NumberStepper
                  value={adv50}
                  min={0}
                  max={adv300 + adv50}
                  widthClass="w-[90px]"
                  onChange={(v) => updateAdvCount("50", v)}
                />
              </div>

              <div className="flex items-center justify-between gap-2 text-[14px]">
                <span className="flex items-center gap-1.5 text-neutral-100 font-medium">
                  <img src="./assets/hits/osu-0.png" alt="Miss" className="h-4" />
                  <span>Misses</span>
                </span>
                <NumberStepper
                  value={advMisses}
                  min={0}
                  max={adv300 + advMisses}
                  widthClass="w-[90px]"
                  onChange={(v) => updateAdvCount("miss", v)}
                />
              </div>

              {/* Stable Legacy Total Score (inline aligned with hit inputs) */}
              <div
                className={`flex items-center justify-between gap-2 text-[13px] transition-opacity ${
                  legacyScoreActive ? "" : "opacity-45"
                }`}
              >
                <Tooltip
                  align="left"
                  content={
                    legacyScoreActive
                      ? t.legacyScoreTooltipActive
                      : !algorithm.supportsLegacyTotalScore
                      ? t.legacyScoreTooltipAlgoUnsupported
                      : t.legacyScoreTooltipNeedStable
                  }
                >
                  <label
                    htmlFor="legacy-total-score"
                    className="text-neutral-200 font-medium cursor-help whitespace-nowrap"
                  >
                    Legacy Score
                  </label>
                </Tooltip>
                <input
                  id="legacy-total-score"
                  type="text"
                  inputMode="numeric"
                  disabled={!legacyScoreActive}
                  value={legacyScoreStr}
                  placeholder={legacyScoreActive ? t.legacyScorePlaceholder : "Stable"}
                  onChange={(e) => {
                    const filtered = e.target.value.replace(/[^\d]/g, "");
                    setLegacyScoreStr(filtered);
                    if (score) setScoreModified(true);
                  }}
                  className="w-[90px] rounded-md border border-white/15 bg-black/30 px-2 py-1 text-right text-[13px] font-semibold text-white placeholder:text-neutral-500 outline-none focus:border-sky-400 disabled:cursor-not-allowed tabular-nums"
                />
              </div>
            </div>

            {/* Right column: Slider Ends / Slider Ticks / Combo */}
            <div className="flex flex-col gap-2">
              <SliderField
                label="Slider Ends"
                value={lazerSlidersActive ? advSliderEnds : maxSliders}
                min={0}
                max={maxSliders}
                inputWidthClass="w-[84px]"
                disabled={!lazerSlidersActive}
                muted={!lazerSlidersActive}
                disabledReason={
                  !algorithm.supportsLazerSliderAccuracy
                    ? t.lazerSliderTooltipAlgoUnsupported
                    : t.lazerSliderTooltipNeedLazer
                }
                onChange={(v) => {
                  setAdvSliderEnds(v);
                  if (score) setScoreModified(true);
                }}
              />
              <SliderField
                label="Slider Ticks"
                value={lazerSlidersActive ? advSliderTicks : maxLargeTicks}
                min={0}
                max={maxLargeTicks}
                inputWidthClass="w-[84px]"
                disabled={!lazerSlidersActive}
                muted={!lazerSlidersActive}
                disabledReason={
                  !algorithm.supportsLazerSliderAccuracy
                    ? t.lazerSliderTooltipAlgoUnsupported
                    : t.lazerSliderTooltipNeedLazer
                }
                onChange={(v) => {
                  setAdvSliderTicks(v);
                  if (score) setScoreModified(true);
                }}
              />
              <SliderField
                label={
                  <span className="flex items-center gap-1">
                    <span>Combo</span>
                    {showCsrWarning && (
                      <Tooltip
                        align="right"
                        content={t.csrComboWarnAdvanced}
                      >
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-300 cursor-help" />
                      </Tooltip>
                    )}
                  </span>
                }
                value={advCombo}
                min={0}
                max={maxCombo}
                suffix="x"
                inputWidthClass="w-[84px]"
                onChange={(v) => {
                  setAdvCombo(v);
                  if (score) setScoreModified(true);
                }}
              />
            </div>
          </div>
        )}

        {/* Main Result Highlight Box */}
        <div className="font-sans rounded-lg border border-white/10 bg-black/30 px-3.5 py-2 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <img src={gradeIcon} alt="grade" className="h-8 w-auto object-contain" />
              <span className="text-[20px] font-semibold text-neutral-100 tabular-nums">
                {formatAcc(displayAcc)}
              </span>
            </div>

            <div className="flex items-baseline gap-3 tabular-nums">
              {ifFcPerf && (
                <div className="flex flex-col items-end leading-none">
                  <span className="text-[11px] text-neutral-400 font-normal">If FC</span>
                  <span className="text-[15px] font-semibold text-sky-300 mt-0.5">
                    {formatPP(ifFcPerf.pp)}
                  </span>
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <span className="text-[26px] font-semibold tracking-tight text-white leading-none">
                  {formatPP(perf.pp)}
                </span>
                {showWysi && (
                  <img src="./assets/wysi.gif" alt="WYSI" className="h-5 w-5" />
                )}
              </div>
            </div>
          </div>

          {/* Skill PP Breakdown */}
          {ppBreakdown.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-white/10 pt-2 text-[13px] tabular-nums">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                {ppBreakdown.map((item) => (
                  <span key={item.label} className="inline-flex items-center gap-1">
                    <span className={`font-semibold ${item.cls}`}>{item.label}</span>
                    <span className="text-neutral-100 font-normal">
                      {item.value.toFixed(1)}
                    </span>
                  </span>
                ))}
              </div>

              {perf.effectiveMissCount != null && perf.effectiveMissCount > 0.01 && (
                <Tooltip
                  align="right"
                  content={
                    <div className="flex flex-col gap-0.5 text-xs">
                      <div>
                        {t.effMissEffective}: {perf.effectiveMissCount.toFixed(2)}
                      </div>
                      {perf.comboBasedEstimatedMissCount != null && (
                        <div>
                          {t.effMissComboEst}: {perf.comboBasedEstimatedMissCount.toFixed(2)}
                        </div>
                      )}
                      {perf.scoreBasedEstimatedMissCount != null && (
                        <div>
                          {t.effMissScoreEst}: {perf.scoreBasedEstimatedMissCount.toFixed(2)}
                        </div>
                      )}
                      {perf.aimEstimatedSliderBreaks != null &&
                        perf.aimEstimatedSliderBreaks > 0 && (
                          <div>
                            {t.effMissAimSliderBreaks}:{" "}
                            {perf.aimEstimatedSliderBreaks.toFixed(2)}
                          </div>
                        )}
                    </div>
                  }
                >
                  <span className="cursor-help text-xs text-neutral-400 hover:text-neutral-200">
                    Eff.Miss {perf.effectiveMissCount.toFixed(1)}
                  </span>
                </Tooltip>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Collapsible Common Mods Quick Table (hidden on score pages) */}
      {!score && (
        <QuickPPTable
          session={session}
          mode="osu"
          algorithmId={algorithm.id}
          client={client}
          supportsLazerSliderAccuracy={algorithm.supportsLazerSliderAccuracy}
          collapsible
          defaultOpen={showQuickTable}
          onToggleOpen={onQuickTableToggle}
        />
      )}
    </div>
  );
}
