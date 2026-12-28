import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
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

const HOLD_INITIAL_DELAY_MS = 350;
const HOLD_REPEAT_MS = 55;
const HOLD_FAST_REPEAT_MS = 30;
const HOLD_FAST_AFTER_TICKS = 15;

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

  const latestRef = useRef({ value, min, max, step, disabled, onChange });
  latestRef.current = { value, min, max, step, disabled, onChange };

  const inputRef = useRef<HTMLInputElement | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const holdCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!focused) {
      setDraft(formatted);
    }
  }, [formatted, focused]);

  const stopHold = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (holdCleanupRef.current) {
      holdCleanupRef.current();
      holdCleanupRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (disabled) stopHold();
  }, [disabled, stopHold]);

  useEffect(() => stopHold, [stopHold]);

  const stepOnce = useCallback((delta: number): boolean => {
    const cur = latestRef.current;
    if (cur.disabled || !cur.onChange) return false;
    const clamped = Math.min(cur.max, Math.max(cur.min, cur.value + delta));
    const next = roundToStep(clamped, cur.step);
    if (next === cur.value) return false;
    cur.onChange(next);
    return true;
  }, []);

  const startHold = useCallback(
    (delta: number) => (e: PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0 || latestRef.current.disabled) return;
      inputRef.current?.blur();
      stopHold();

      if (!stepOnce(delta)) return;

      let ticks = 0;
      const schedule = (delay: number) => {
        holdTimerRef.current = window.setTimeout(() => {
          if (!stepOnce(delta)) {
            stopHold();
            return;
          }
          ticks += 1;
          schedule(ticks >= HOLD_FAST_AFTER_TICKS ? HOLD_FAST_REPEAT_MS : HOLD_REPEAT_MS);
        }, delay);
      };

      const onGlobalStop = () => stopHold();
      window.addEventListener("pointerup", onGlobalStop);
      window.addEventListener("pointercancel", onGlobalStop);
      window.addEventListener("blur", onGlobalStop);
      holdCleanupRef.current = () => {
        window.removeEventListener("pointerup", onGlobalStop);
        window.removeEventListener("pointercancel", onGlobalStop);
        window.removeEventListener("blur", onGlobalStop);
      };

      schedule(HOLD_INITIAL_DELAY_MS);
    },
    [stepOnce, stopHold]
  );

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
          ref={inputRef}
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
        <div className="flex flex-col border-l border-white/12 w-[22px] shrink-0 bg-white/[0.04] select-none">
          <button
            type="button"
            tabIndex={-1}
            aria-label={t.ariaIncrease}
            disabled={value >= max}
            onPointerDown={startHold(step)}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onPointerCancel={stopHold}
            onClick={(e) => {
              if (e.detail === 0) stepOnce(step);
            }}
            className="flex-1 flex items-center justify-center text-neutral-200 hover:bg-sky-500/30 hover:text-white active:bg-sky-500/45 disabled:opacity-30 disabled:hover:bg-transparent transition"
          >
            <ChevronUp className="h-3.5 w-3.5 stroke-[2.5]" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={t.ariaDecrease}
            disabled={value <= min}
            onPointerDown={startHold(-step)}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onPointerCancel={stopHold}
            onClick={(e) => {
              if (e.detail === 0) stepOnce(-step);
            }}
            className="flex-1 flex items-center justify-center border-t border-white/12 text-neutral-200 hover:bg-sky-500/30 hover:text-white active:bg-sky-500/45 disabled:opacity-30 disabled:hover:bg-transparent transition"
          >
            <ChevronDown className="h-3.5 w-3.5 stroke-[2.5]" />
          </button>
        </div>
      )}
    </div>
  );
}
