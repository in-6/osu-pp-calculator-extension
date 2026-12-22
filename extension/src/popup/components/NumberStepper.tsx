import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useI18n } from "../../shared/i18nContext";

interface NumberStepperProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  disabled?: boolean;
  onChange?: (value: number) => void;
  formatValue?: (value: number) => string;
  widthClass?: string;
  ariaLabel?: string;
}

function roundToStep(val: number, step: number): number {
  const decimals = (String(step).split(".")[1] || "").length;
  const factor = Math.pow(10, Math.max(decimals, step < 1 ? 2 : 0));
  return Math.round(val * factor) / factor;
}

export function NumberStepper({
  value,
  min,
  max,
  step = 1,
  suffix = "",
  disabled = false,
  onChange,
  formatValue,
  widthClass = "w-[104px]",
  ariaLabel,
}: NumberStepperProps) {
  const { t } = useI18n();
  const formatted = formatValue ? formatValue(value) : String(value);
  const [draft, setDraft] = useState(formatted);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(formatted);
    }
  }, [formatted, focused]);

  const applyClamped = (raw: number) => {
    if (!onChange || disabled || !Number.isFinite(raw)) return;
    const clamped = Math.min(max, Math.max(min, raw));
    onChange(roundToStep(clamped, step));
  };

  const handleInputChange = (rawText: string) => {
    setDraft(rawText);
    if (!onChange || disabled) return;
    const trimmed = rawText.trim();
    if (trimmed === "" || trimmed === "-" || trimmed.endsWith(".")) return;
    const parsed = Number(trimmed);
    if (Number.isFinite(parsed)) {
      const clamped = Math.min(max, Math.max(min, parsed));
      onChange(roundToStep(clamped, step < 1 ? 0.01 : 1));
    }
  };

  const commitOnBlur = () => {
    setFocused(false);
    const parsed = Number(draft);
    if (!Number.isFinite(parsed)) {
      setDraft(formatted);
      return;
    }
    const clamped = Math.min(max, Math.max(min, parsed));
    const finalVal = roundToStep(clamped, step < 1 ? 0.01 : 1);
    onChange?.(finalVal);
    setDraft(formatValue ? formatValue(finalVal) : String(finalVal));
  };

  const nudge = (delta: number) => {
    if (disabled || !onChange) return;
    applyClamped(value + delta);
  };

  return (
    <div
      className={`inline-flex items-stretch overflow-hidden rounded-md border transition ${widthClass} ${
        disabled
          ? "border-white/10 bg-black/25 opacity-55 cursor-not-allowed"
          : focused
          ? "border-sky-400/80 bg-sky-900/35 ring-1 ring-sky-400/30"
          : "border-white/15 bg-black/30 hover:border-sky-400/50"
      }`}
    >
      <div className="flex flex-1 items-center min-w-0 px-2">
        <input
          type="number"
          aria-label={ariaLabel}
          disabled={disabled}
          min={min}
          max={max}
          step={step}
          value={draft}
          onFocus={(e) => {
            setFocused(true);
            e.currentTarget.select();
          }}
          onBlur={commitOnBlur}
          onChange={(e) => handleInputChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.currentTarget.blur();
            } else if (e.key === "Escape") {
              setDraft(formatted);
              e.currentTarget.blur();
            }
          }}
          className={`w-full min-w-0 bg-transparent py-1 text-right text-[14px] font-semibold tabular-nums outline-none ${
            disabled ? "cursor-not-allowed text-neutral-400" : "text-white"
          }`}
        />
        {suffix && (
          <span className="ml-0.5 text-[13px] font-medium text-neutral-300 shrink-0">
            {suffix}
          </span>
        )}
      </div>

      {!disabled && (
        <div className="flex flex-col border-l border-white/12 w-[22px] shrink-0 bg-white/[0.04]">
          <button
            type="button"
            tabIndex={-1}
            aria-label={t.ariaIncrease}
            disabled={value >= max}
            onClick={() => nudge(step)}
            className="flex-1 flex items-center justify-center text-neutral-200 hover:bg-sky-500/30 hover:text-white active:bg-sky-500/45 disabled:opacity-30 disabled:hover:bg-transparent transition"
          >
            <ChevronUp className="h-3.5 w-3.5 stroke-[2.5]" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={t.ariaDecrease}
            disabled={value <= min}
            onClick={() => nudge(-step)}
            className="flex-1 flex items-center justify-center border-t border-white/12 text-neutral-200 hover:bg-sky-500/30 hover:text-white active:bg-sky-500/45 disabled:opacity-30 disabled:hover:bg-transparent transition"
          >
            <ChevronDown className="h-3.5 w-3.5 stroke-[2.5]" />
          </button>
        </div>
      )}
    </div>
  );
}
