import { useEffect, useMemo, useState } from "react";
import type { BeatmapCalcSession } from "../../engine/wasmClient";
import { useI18n } from "../../shared/i18nContext";
import {
  bitmaskFromMods,
  modKeysFromAcronyms,
  toggleModKey,
  type ModKey,
} from "../../shared/mods";
import {
  calculateCatchAccuracyPercent,
  calculateGradeCatch,
  calculateGradeMania,
  calculateGradeTaiko,
  calculateManiaAccuracyPercent,
  calculateTaikoAccuracyPercent,
  formatAcc,
  formatBpm,
  formatPP,
  formatStat,
  getGradeIconPath,
} from "../../shared/osuMath";
import type {
  AlgorithmInfo,
  BeatmapInfoDto,
  GameMode,
  ParsedScoreContext,
} from "../../shared/types";
import { ModButton } from "./ModButton";
import { NumberStepper } from "./NumberStepper";
import { QuickPPTable } from "./QuickPPTable";
import { ScoreBanner } from "./ScoreBanner";
import { StarBadge } from "./StarBadge";
import { Tooltip } from "./Tooltip";

interface OtherModeCalculatorProps {
  session: BeatmapCalcSession;
  baseInfo: BeatmapInfoDto;
  mode: Exclude<GameMode, "osu">;
  algorithm: AlgorithmInfo;
  score?: ParsedScoreContext;
}

const TAIKO_MODS: ModKey[] = [
  "HIDDEN",
  "HARD_ROCK",
  "DOUBLE_TIME",
  "FLASH_LIGHT",
  "NO_FAIL",
  "EASY",
  "HALF_TIME",
];
const CATCH_MODS: ModKey[] = [
  "HIDDEN",
  "HARD_ROCK",
  "DOUBLE_TIME",
  "FLASH_LIGHT",
  "NO_FAIL",
  "EASY",
  "HALF_TIME",
];
const MANIA_MODS: ModKey[] = [
  "HIDDEN",
  "DOUBLE_TIME",
  "FLASH_LIGHT",
  "NO_FAIL",
  "EASY",
  "HALF_TIME",
];

export function OtherModeCalculator({
  session,
  baseInfo,
  mode,
  algorithm,
  score,
}: OtherModeCalculatorProps) {
  const { t } = useI18n();
  const [mods, setMods] = useState<ModKey[]>(() =>
    score ? modKeysFromAcronyms(score.mods) : []
  );

  const modsBits = useMemo(() => bitmaskFromMods(mods), [mods]);
  const client = score?.client ?? "stable";

  const diff = useMemo(
    () =>
      session.calculateDifficulty({
        algorithmId: algorithm.id,
        mode,
        client,
        mods: modsBits,
      }),
    [session, algorithm.id, mode, client, modsBits]
  );

  // Taiko state
  const [taikoCombo, setTaikoCombo] = useState(score?.combo ?? diff.maxCombo);
  const [taiko100, setTaiko100] = useState(score?.n100 ?? 0);
  const [taikoMiss, setTaikoMiss] = useState(score?.misses ?? 0);

  // Catch state
  const [catchCombo, setCatchCombo] = useState(score?.combo ?? diff.maxCombo);
  const [catchMiss, setCatchMiss] = useState(score?.misses ?? 0);
  const [catchDropletMiss, setCatchDropletMiss] = useState(score?.nKatu ?? 0);

  // Mania state
  const [mania300, setMania300] = useState(score?.n300 ?? 0);
  const [mania200, setMania200] = useState(score?.nKatu ?? 0);
  const [mania100, setMania100] = useState(score?.n100 ?? 0);
  const [mania50, setMania50] = useState(score?.n50 ?? 0);
  const [maniaMiss, setManiaMiss] = useState(score?.misses ?? 0);

  useEffect(() => {
    if (!score) {
      setTaikoCombo(diff.maxCombo);
      setCatchCombo(diff.maxCombo);
    }
  }, [diff.maxCombo, score]);

  const handleToggleMod = (m: ModKey) => {
    setMods((prev) => toggleModKey(prev, m));
  };

  const result = useMemo(() => {
    if (mode === "taiko") {
      const total = diff.nObjects || baseInfo.nCircles || baseInfo.nObjects;
      const n300 = Math.max(0, total - taiko100 - taikoMiss);
      const perf = session.calculatePerformance({
        algorithmId: algorithm.id,
        mode: "taiko",
        client,
        mods: modsBits,
        combo: taikoCombo,
        n300,
        n100: taiko100,
        misses: taikoMiss,
      });
      const acc = calculateTaikoAccuracyPercent(n300, taiko100, taikoMiss);
      const grade = calculateGradeTaiko(n300, taiko100, taikoMiss);
      return {
        perf,
        acc,
        gradeIcon: getGradeIconPath(grade, mods),
        autoPrimary: n300,
        breakdown: [
          perf.ppDifficulty != null
            ? { label: "Difficulty", value: perf.ppDifficulty, cls: "color-difficulty" }
            : null,
          perf.ppAccuracy != null
            ? { label: "Accuracy", value: perf.ppAccuracy, cls: "color-acc" }
            : null,
        ].filter(Boolean) as { label: string; value: number; cls: string }[],
      };
    }

    if (mode === "catch") {
      const perf = session.calculatePerformance({
        algorithmId: algorithm.id,
        mode: "catch",
        client,
        mods: modsBits,
        combo: catchCombo,
        misses: catchMiss,
        nKatu: catchDropletMiss,
      });
      const acc = calculateCatchAccuracyPercent({
        fruits: diff.nFruits,
        drops: diff.nDroplets,
        droplets: diff.nTinyDroplets,
        missesFruitsAndDrops: catchMiss,
        missedDroplets: catchDropletMiss,
      });
      const grade = calculateGradeCatch(acc);
      return {
        perf,
        acc,
        gradeIcon: getGradeIconPath(grade, mods),
        autoPrimary: 0,
        breakdown: [] as { label: string; value: number; cls: string }[],
      };
    }

    // Mania
    const total = diff.nObjects || baseInfo.nObjects;
    const n320 = Math.max(0, total - mania300 - mania200 - mania100 - mania50 - maniaMiss);
    const perf = session.calculatePerformance({
      algorithmId: algorithm.id,
      mode: "mania",
      client,
      mods: modsBits,
      nGeki: n320,
      n300: mania300,
      nKatu: mania200,
      n100: mania100,
      n50: mania50,
      misses: maniaMiss,
    });
    const acc = calculateManiaAccuracyPercent({
      n320,
      n300: mania300,
      n200: mania200,
      n100: mania100,
      n50: mania50,
      misses: maniaMiss,
    });
    const grade = calculateGradeMania(acc);
    return {
      perf,
      acc,
      gradeIcon: getGradeIconPath(grade, mods),
      autoPrimary: n320,
      breakdown: [
        perf.ppDifficulty != null
          ? { label: "Difficulty", value: perf.ppDifficulty, cls: "color-difficulty" }
          : null,
      ].filter(Boolean) as { label: string; value: number; cls: string }[],
    };
  }, [
    mode,
    diff,
    baseInfo,
    session,
    algorithm.id,
    client,
    modsBits,
    mods,
    taikoCombo,
    taiko100,
    taikoMiss,
    catchCombo,
    catchMiss,
    catchDropletMiss,
    mania300,
    mania200,
    mania100,
    mania50,
    maniaMiss,
  ]);

  const modeMods = mode === "taiko" ? TAIKO_MODS : mode === "catch" ? CATCH_MODS : MANIA_MODS;

  return (
    <div className="flex flex-col gap-2">
      {score && <ScoreBanner score={score} />}

      {!score && (
        <QuickPPTable
          session={session}
          mode={mode}
          algorithmId={algorithm.id}
          client={client}
          collapsible={false}
        />
      )}

      {/* Classic Custom Calculator Card */}
      <section className="osu-card px-3 py-3 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-4">
          {/* Left: Mod grid + stats */}
          <div className="flex flex-col items-center gap-2 flex-1">
            {mode === "mania" ? (
              <div className="grid grid-cols-3 gap-1.5 justify-items-center">
                {modeMods.map((m) => (
                  <ModButton
                    key={m}
                    mod={m}
                    size="lg"
                    active={mods.includes(m)}
                    onClick={() => handleToggleMod(m)}
                  />
                ))}
              </div>
            ) : (
              <div className="flex flex-col gap-1 items-center">
                <div className="flex gap-1">
                  {modeMods.slice(0, 4).map((m) => (
                    <ModButton
                      key={m}
                      mod={m}
                      size="md"
                      active={mods.includes(m)}
                      onClick={() => handleToggleMod(m)}
                    />
                  ))}
                </div>
                <div className="flex gap-1 justify-center">
                  {modeMods.slice(4).map((m) => (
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
            )}

            <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[13px] text-neutral-200 tabular-nums">
              {mode === "catch" && <span>AR: {formatStat(diff.ar)}</span>}
              {mode === "catch" && <span>CS: {formatStat(diff.cs)}</span>}
              {mode !== "catch" && <span>OD: {formatStat(diff.od)}</span>}
              <span>HP: {formatStat(diff.hp)}</span>
              <span className="text-slate-500">|</span>
              <span>BPM: {formatBpm(diff.bpm)}</span>
            </div>
          </div>

          {/* Right: Mode-specific hit steppers */}
          <div className="grid grid-cols-[auto_90px] items-center gap-x-2.5 gap-y-1.5 shrink-0">
            {mode === "taiko" && (
              <>
                <span className="text-xs font-semibold text-slate-300 text-right">Combo</span>
                <NumberStepper
                  value={taikoCombo}
                  min={0}
                  max={diff.maxCombo}
                  widthClass="w-[84px]"
                  onChange={setTaikoCombo}
                />

                <img
                  src="./assets/hits/taiko-great.png"
                  alt="Great"
                  className="h-5 justify-self-center"
                />
                <Tooltip content={t.autoPrimaryHitTooltip} align="right">
                  <NumberStepper
                    value={result.autoPrimary}
                    min={0}
                    max={diff.nObjects}
                    disabled
                    widthClass="w-[84px]"
                  />
                </Tooltip>

                <img
                  src="./assets/hits/taiko-ok.png"
                  alt="OK"
                  className="h-5 justify-self-center"
                />
                <NumberStepper
                  value={taiko100}
                  min={0}
                  max={diff.nObjects}
                  widthClass="w-[84px]"
                  onChange={setTaiko100}
                />

                <img
                  src="./assets/hits/taiko-miss.png"
                  alt="Miss"
                  className="h-5 justify-self-center"
                />
                <NumberStepper
                  value={taikoMiss}
                  min={0}
                  max={diff.nObjects}
                  widthClass="w-[84px]"
                  onChange={setTaikoMiss}
                />
              </>
            )}

            {mode === "catch" && (
              <>
                <span className="text-xs font-semibold text-slate-300 text-right">Combo</span>
                <NumberStepper
                  value={catchCombo}
                  min={0}
                  max={diff.maxCombo}
                  widthClass="w-[84px]"
                  onChange={setCatchCombo}
                />

                <div className="flex flex-col items-center leading-none">
                  <span className="text-[10px] text-slate-400">Miss</span>
                  <div className="flex items-center gap-0.5 mt-0.5">
                    <img src="./assets/hits/catch-fruit.png" alt="fruit" className="h-3.5" />
                    <span className="text-[10px] text-slate-400">+</span>
                    <img src="./assets/hits/catch-drop.png" alt="drop" className="h-3.5" />
                  </div>
                </div>
                <NumberStepper
                  value={catchMiss}
                  min={0}
                  max={diff.nFruits + diff.nDroplets}
                  widthClass="w-[84px]"
                  onChange={setCatchMiss}
                />

                <div className="flex flex-col items-center leading-none">
                  <span className="text-[10px] text-slate-400">Miss</span>
                  <img
                    src="./assets/hits/catch-droplet.png"
                    alt="droplet"
                    className="h-3.5 mt-0.5"
                  />
                </div>
                <NumberStepper
                  value={catchDropletMiss}
                  min={0}
                  max={diff.nTinyDroplets}
                  widthClass="w-[84px]"
                  onChange={setCatchDropletMiss}
                />
              </>
            )}

            {mode === "mania" && (
              <>
                <img
                  src="./assets/hits/mania-320.png"
                  alt="320"
                  className="h-4 justify-self-center"
                />
                <Tooltip content={t.autoPrimaryHitTooltip} align="right">
                  <NumberStepper
                    value={result.autoPrimary}
                    min={0}
                    max={diff.nObjects}
                    disabled
                    widthClass="w-[84px]"
                  />
                </Tooltip>

                <img
                  src="./assets/hits/mania-300.png"
                  alt="300"
                  className="h-4 justify-self-center"
                />
                <NumberStepper
                  value={mania300}
                  min={0}
                  max={diff.nObjects}
                  widthClass="w-[84px]"
                  onChange={setMania300}
                />

                <img
                  src="./assets/hits/mania-200.png"
                  alt="200"
                  className="h-4 justify-self-center"
                />
                <NumberStepper
                  value={mania200}
                  min={0}
                  max={diff.nObjects}
                  widthClass="w-[84px]"
                  onChange={setMania200}
                />

                <img
                  src="./assets/hits/mania-100.png"
                  alt="100"
                  className="h-4 justify-self-center"
                />
                <NumberStepper
                  value={mania100}
                  min={0}
                  max={diff.nObjects}
                  widthClass="w-[84px]"
                  onChange={setMania100}
                />

                <img
                  src="./assets/hits/mania-50.png"
                  alt="50"
                  className="h-4 justify-self-center"
                />
                <NumberStepper
                  value={mania50}
                  min={0}
                  max={diff.nObjects}
                  widthClass="w-[84px]"
                  onChange={setMania50}
                />

                <img
                  src="./assets/hits/mania-0.png"
                  alt="Miss"
                  className="h-4 justify-self-center"
                />
                <NumberStepper
                  value={maniaMiss}
                  min={0}
                  max={diff.nObjects}
                  widthClass="w-[84px]"
                  onChange={setManiaMiss}
                />
              </>
            )}
          </div>
        </div>

        {/* Bottom Classic Result Strip */}
        <div className="font-sans rounded-lg border border-white/10 bg-black/30 px-3 py-2.5 flex items-center justify-around tabular-nums">
          <StarBadge diff={diff} showFL={mods.includes("FLASH_LIGHT")} />
          <img src={result.gradeIcon} alt="grade" className="h-8 w-auto object-contain" />
          <span className="text-[20px] font-semibold text-neutral-100">{formatAcc(result.acc)}</span>
          <Tooltip
            align="right"
            content={
              result.breakdown.length > 0 ? (
                <div className="flex flex-col gap-1">
                  {result.breakdown.map((b) => (
                    <div key={b.label} className="flex items-center justify-between gap-3">
                      <span className={`font-semibold ${b.cls}`}>{b.label}</span>
                      <span className="font-normal text-white">{formatPP(b.value)}</span>
                    </div>
                  ))}
                </div>
              ) : null
            }
          >
            <span className="text-[24px] font-semibold text-white cursor-default">
              {formatPP(result.perf.pp)}
            </span>
          </Tooltip>
        </div>
      </section>
    </div>
  );
}
