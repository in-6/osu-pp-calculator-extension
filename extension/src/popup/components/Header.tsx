import { RefreshCw, Settings } from "lucide-react";
import { useI18n } from "../../shared/i18nContext";
import { beatmapCoverUrl } from "../../shared/osuMath";
import type { AlgorithmInfo, BeatmapHeaderInfo } from "../../shared/types";
import { Tooltip } from "./Tooltip";

interface HeaderProps {
  header: BeatmapHeaderInfo;
  algorithms: AlgorithmInfo[];
  algorithmId: number;
  onAlgorithmChange: (id: number) => void;
  onRefresh: () => void;
  onOpenSettings: () => void;
  refreshing?: boolean;
}

const MODE_ICONS: Record<BeatmapHeaderInfo["mode"], string> = {
  osu: "./assets/modes/osu.png",
  taiko: "./assets/modes/taiko.png",
  catch: "./assets/modes/catch.png",
  mania: "./assets/modes/mania.png",
};

function shortAlgoLabel(algo: AlgorithmInfo, latestTag: string): string {
  switch (algo.name) {
    case "REWORK_20260706":
      return latestTag;
    case "REWORK_202510":
      return "2025-10";
    case "REWORK_202502":
      return "2025-02";
    case "REWORK_202411":
      return "2024-11 (CSR)";
    case "PRECSR_202210":
      return "2022-10 (Pre-CSR)";
    default:
      return algo.name;
  }
}

export function Header({
  header,
  algorithms,
  algorithmId,
  onAlgorithmChange,
  onRefresh,
  onOpenSettings,
  refreshing = false,
}: HeaderProps) {
  const { t } = useI18n();
  const cover = header.beatmapSetId ? beatmapCoverUrl(header.beatmapSetId) : "";

  return (
    <header
      className="relative bg-[#1a1c22] bg-cover bg-center px-3.5 py-2.5 flex flex-col gap-1.5"
      style={
        cover
          ? {
              backgroundImage: `linear-gradient(180deg, rgba(14, 16, 20, 0.56) 0%, rgba(14, 16, 20, 0.72) 100%), url('${cover}')`,
            }
          : undefined
      }
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <h1
            className="truncate text-[19px] font-bold leading-snug text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]"
            title={header.title}
          >
            {header.title}
          </h1>
          <div
            className="truncate text-[15px] font-medium text-neutral-100 mt-0.5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]"
            title={`${header.artist}${header.creator ? ` · ${header.creator}` : ""}`}
          >
            <span>{header.artist || "Unknown Artist"}</span>
            {header.creator ? (
              <span className="text-neutral-200/95"> · {header.creator}</span>
            ) : null}
          </div>
          <div
            className="truncate text-[14px] font-normal leading-snug text-neutral-200 mt-0.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]"
            title={header.difficultyName}
          >
            {header.difficultyName || `#${header.beatmapId}`}
          </div>
        </div>

        <div className="flex flex-col items-end gap-2 shrink-0 pt-0.5">
          <div className="flex items-center gap-1.5">
            <a
              href={`https://osu.ppy.sh/b/${header.beatmapId}`}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-medium text-neutral-200 hover:text-sky-300 transition tabular-nums drop-shadow"
            >
              /b/{header.beatmapId}
            </a>
            <img
              src={MODE_ICONS[header.mode]}
              alt={header.mode}
              className="h-5 w-5 object-contain"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <Tooltip content={t.refreshBeatmapTooltip} position="bottom" align="right">
              <button
                type="button"
                onClick={onRefresh}
                className="rounded p-1 text-neutral-200 hover:bg-white/15 hover:text-white transition"
                aria-label={t.ariaRefreshBeatmap}
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
              </button>
            </Tooltip>
            <Tooltip content={t.settingsTooltip} position="bottom" align="right">
              <button
                type="button"
                onClick={onOpenSettings}
                className="rounded p-1 text-neutral-200 hover:bg-white/15 hover:text-white transition"
                aria-label={t.ariaSettings}
              >
                <Settings className="h-4 w-4" />
              </button>
            </Tooltip>
          </div>
        </div>
      </div>

      {/* Algorithm Version Switcher Strip */}
      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/15">
        <span className="text-[13px] font-medium text-neutral-200">{t.algorithmVersion}</span>

        <select
          aria-label={t.ariaSelectAlgorithm}
          value={algorithmId}
          onChange={(e) => onAlgorithmChange(Number(e.target.value))}
          className="rounded-md border border-white/20 bg-black/50 px-2.5 py-1 text-[13px] font-semibold text-white outline-none focus:border-sky-400 hover:border-white/35 transition cursor-pointer"
        >
          {algorithms.map((algo) => (
            <option key={algo.id} value={algo.id} className="bg-[#23262e] text-white">
              {shortAlgoLabel(algo, t.algoLatestTag)}
            </option>
          ))}
        </select>
      </div>
    </header>
  );
}
