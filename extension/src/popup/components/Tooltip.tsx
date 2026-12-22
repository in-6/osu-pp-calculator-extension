import React, { useState } from "react";

interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactNode;
  align?: "center" | "left" | "right";
  position?: "top" | "bottom";
  className?: string;
}

export function Tooltip({
  content,
  children,
  align = "center",
  position = "top",
  className = "",
}: TooltipProps) {
  const [open, setOpen] = useState(false);

  const alignClass =
    align === "left"
      ? "left-0"
      : align === "right"
      ? "right-0"
      : "left-1/2 -translate-x-1/2";

  const posClass = position === "bottom" ? "top-full mt-1.5" : "bottom-full mb-1.5";

  return (
    <span
      className={`relative inline-flex items-center ${className}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open && content && (
        <span
          role="tooltip"
          className={`pointer-events-none absolute z-50 ${posClass} ${alignClass} w-max max-w-[230px] whitespace-normal break-words leading-snug rounded-md border border-white/12 bg-[#11131a]/95 px-2.5 py-1.5 text-[11px] text-slate-100 shadow-xl backdrop-blur-md`}
        >
          {content}
        </span>
      )}
    </span>
  );
}
