import { MOD_META, type ModKey } from "../../shared/mods";

interface ModButtonProps {
  mod: ModKey;
  active: boolean;
  onClick?: () => void;
  disabled?: boolean;
  size?: "sm" | "md" | "lg";
}

const SIZE_CLASSES = {
  sm: "w-9 h-7",
  md: "w-11 h-8",
  lg: "w-12 h-9",
};

export function ModButton({
  mod,
  active,
  onClick,
  disabled = false,
  size = "md",
}: ModButtonProps) {
  const meta = MOD_META[mod];
  return (
    <button
      type="button"
      title={`${meta.name} (${meta.acronym})`}
      disabled={disabled}
      onClick={onClick}
      className={`relative flex items-center justify-center rounded transition duration-150 ${SIZE_CLASSES[size]} ${
        active
          ? "grayscale-0 opacity-100 drop-shadow-[0_1px_4px_rgba(0,0,0,0.55)]"
          : "grayscale opacity-65 hover:opacity-90"
      } ${disabled ? "cursor-default" : "cursor-pointer hover:scale-105 active:scale-95"}`}
    >
      <img
        src={meta.icon}
        alt={meta.acronym}
        draggable={false}
        className="max-h-full max-w-full object-contain"
      />
    </button>
  );
}
