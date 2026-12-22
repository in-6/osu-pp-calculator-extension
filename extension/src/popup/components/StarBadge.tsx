import { getStarBadgeStyle } from "../../shared/osuMath";
import type { DifficultyDto } from "../../shared/types";
import { Tooltip } from "./Tooltip";

interface StarBadgeProps {
  diff: DifficultyDto | null | undefined;
  showFL?: boolean;
  compact?: boolean;
}

function OsuStarIcon({ className = "h-3 w-3" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M10.788 3.21c.448-1.077 1.976-1.077 2.424 0l2.082 5.006 5.404.434c1.164.093 1.636 1.545.749 2.305l-4.117 3.527 1.257 5.273c.271 1.136-.964 2.033-1.96 1.425L12 18.354 7.373 21.18c-.996.608-2.231-.29-1.96-1.425l1.257-5.273-4.117-3.527c-.887-.76-.415-2.212.749-2.305l5.404-.434 2.082-5.005Z" />
    </svg>
  );
}

export function StarBadge({ diff, showFL = false, compact = false }: StarBadgeProps) {
  if (!diff) {
    return (
      <span className="font-sans inline-flex items-center gap-1 rounded-full bg-neutral-700/70 px-2.5 py-0.5 text-[13px] font-semibold text-neutral-300 tabular-nums">
        <OsuStarIcon className="h-3 w-3" />
        <span>?</span>
      </span>
    );
  }

  const style = getStarBadgeStyle(diff.stars);
  const parts: { label: string; value: number; className: string }[] = [];

  if (diff.mode === "osu") {
    if (diff.aim != null) parts.push({ label: "Aim", value: diff.aim, className: "color-aim" });
    if (diff.speed != null)
      parts.push({ label: "Speed", value: diff.speed, className: "color-speed" });
    if (diff.reading != null && diff.reading > 0)
      parts.push({ label: "Reading", value: diff.reading, className: "color-reading" });
    if (showFL && diff.flashlight != null && diff.flashlight > 0)
      parts.push({ label: "FL", value: diff.flashlight, className: "color-flashlight" });
  } else if (diff.mode === "taiko") {
    if (diff.color != null)
      parts.push({ label: "Colour", value: diff.color, className: "text-cyan-400" });
    if (diff.stamina != null)
      parts.push({ label: "Stamina", value: diff.stamina, className: "text-red-400" });
    if (diff.rhythm != null)
      parts.push({ label: "Rhythm", value: diff.rhythm, className: "text-emerald-400" });
    if (diff.taikoReading != null && diff.taikoReading > 0)
      parts.push({ label: "Reading", value: diff.taikoReading, className: "color-reading" });
  }

  const badge = (
    <span
      className={`font-sans inline-flex items-center justify-center rounded-full font-semibold leading-none tabular-nums ${
        compact ? "gap-1 px-2.5 py-[3px] text-[12.5px]" : "gap-1.5 px-3 py-[5px] text-[15px]"
      }`}
      style={style}
    >
      <OsuStarIcon className={compact ? "h-2.5 w-2.5 shrink-0" : "h-3 w-3 shrink-0"} />
      <span>{diff.stars.toFixed(2)}</span>
    </span>
  );

  if (parts.length === 0) return badge;

  return (
    <Tooltip
      align="right"
      content={
        <div className="flex flex-col gap-1 text-xs">
          {parts.map((p) => (
            <div key={p.label} className="flex items-center justify-between gap-3 tabular-nums">
              <span className={`font-semibold ${p.className}`}>{p.label}</span>
              <span className="font-semibold text-white">{p.value.toFixed(2)} ★</span>
            </div>
          ))}
        </div>
      }
    >
      {badge}
    </Tooltip>
  );
}
