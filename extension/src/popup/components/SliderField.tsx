import React from "react";
import { NumberStepper } from "./NumberStepper";
import { Tooltip } from "./Tooltip";

interface SliderFieldProps {
  label: React.ReactNode;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  extraRight?: React.ReactNode;
  onChange?: (value: number) => void;
  disabled?: boolean;
  disabledReason?: string;
  muted?: boolean;
  onHoverChange?: (hovering: boolean) => void;
  sliderMin?: number;
  formatValue?: (v: number) => string;
  inputWidthClass?: string;
  hideSlider?: boolean;
}

export function SliderField({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = "",
  extraRight,
  onChange,
  disabled = false,
  disabledReason,
  muted = false,
  onHoverChange,
  sliderMin,
  formatValue,
  inputWidthClass = "w-[104px]",
  hideSlider = false,
}: SliderFieldProps) {
  const effectiveSliderMin = sliderMin ?? min;
  const clampedSliderVal = Math.min(max, Math.max(effectiveSliderMin, value));
  const pct =
    max > effectiveSliderMin
      ? ((clampedSliderVal - effectiveSliderMin) / (max - effectiveSliderMin)) * 100
      : 0;

  const content = (
    <div
      className={`flex flex-col gap-1.5 w-full transition-opacity ${
        muted ? "opacity-45" : ""
      } ${disabled && disabledReason ? "cursor-help" : ""}`}
      onMouseEnter={() => onHoverChange?.(true)}
      onMouseLeave={() => onHoverChange?.(false)}
    >
      <div className="flex items-center justify-between gap-2 text-[14px]">
        <div className="flex items-center gap-1.5 text-neutral-100 font-medium min-w-0">
          {label}
        </div>
        <div className="flex items-center gap-2 shrink-0 tabular-nums">
          {extraRight}
          <NumberStepper
            value={value}
            min={min}
            max={max}
            step={step}
            suffix={suffix}
            disabled={disabled}
            onChange={onChange}
            formatValue={formatValue}
            widthClass={inputWidthClass}
          />
        </div>
      </div>

      {!hideSlider && (
        <input
          type="range"
          className="osu-slider"
          min={effectiveSliderMin}
          max={max}
          step={step}
          value={clampedSliderVal}
          disabled={disabled || max <= effectiveSliderMin}
          onChange={(e) => {
            if (!onChange || disabled) return;
            const v = Number(e.target.value);
            if (Number.isFinite(v)) onChange(v);
          }}
          style={{
            background: `linear-gradient(to right, rgba(147, 197, 253, 0.5) 0%, rgba(147, 197, 253, 0.5) ${pct}%, rgba(75, 85, 99, 0.55) ${pct}%, rgba(75, 85, 99, 0.55) 100%)`,
          }}
        />
      )}
    </div>
  );

  if (disabled && disabledReason) {
    return (
      <Tooltip content={disabledReason} className="w-full block">
        {content}
      </Tooltip>
    );
  }
  return content;
}
