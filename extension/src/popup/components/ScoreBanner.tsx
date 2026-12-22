import { RotateCcw } from "lucide-react";
import { useI18n } from "../../shared/i18nContext";
import { modKeysFromAcronyms } from "../../shared/mods";
import { getGradeIconPath } from "../../shared/osuMath";
import type { ParsedScoreContext } from "../../shared/types";

interface ScoreBannerProps {
  score: ParsedScoreContext;
  modified?: boolean;
  onResetToScore?: () => void;
}

export function ScoreBanner({ score, modified = false, onResetToScore }: ScoreBannerProps) {
  const { t } = useI18n();
  const modsLabel = score.mods.length > 0 ? score.mods.join("") : "NM";
  const gradeSrc = score.rank
    ? getGradeIconPath(score.rank, modKeysFromAcronyms(score.mods))
    : null;

  return (
    <div className="osu-card px-3 py-2 flex items-center justify-between gap-2 text-xs border-sky-400/25">
      <div className="flex items-center gap-2 min-w-0">
        {gradeSrc && (
          <img src={gradeSrc} alt={score.rank ?? ""} className="h-5 w-auto shrink-0" />
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-bold text-white truncate max-w-[140px]">
              {score.player ?? `Score #${score.scoreId}`}
            </span>
            <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200">
              {score.client === "lazer" ? "Lazer" : "Stable"}
            </span>
            <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
              +{modsLabel}
              {score.clockRate ? ` (${score.clockRate.toFixed(2)}x)` : ""}
            </span>
          </div>
          <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
            {score.combo !== null ? `${score.combo}x` : ""}
            {score.accuracy !== null ? ` · ${score.accuracy.toFixed(2)}%` : ""}
            {` · ${score.n300}/${score.n100}/${score.n50}/${score.misses}`}
          </div>
        </div>
      </div>

      {modified && onResetToScore && (
        <button
          type="button"
          onClick={onResetToScore}
          className="shrink-0 inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/20 hover:text-white transition"
          title={t.revertChangesTitle}
        >
          <RotateCcw className="h-3 w-3" />
          <span>{t.revertChanges}</span>
        </button>
      )}
    </div>
  );
}
