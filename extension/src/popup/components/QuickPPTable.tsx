import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { BeatmapCalcSession } from "../../engine/wasmClient";
import { useI18n } from "../../shared/i18nContext";
import { bitmaskFromMods, type ModKey } from "../../shared/mods";
import { formatPP, generateOsuHitResultsFromAccuracy } from "../../shared/osuMath";
import type { ClientMode, DifficultyDto, GameMode } from "../../shared/types";
import { ModButton } from "./ModButton";
import { StarBadge } from "./StarBadge";

interface QuickPPTableProps {
  session: BeatmapCalcSession;
  mode: GameMode;
  algorithmId: number;
  client: ClientMode;
  supportsLazerSliderAccuracy?: boolean;
  collapsible?: boolean;
  defaultOpen?: boolean;
  onToggleOpen?: (open: boolean) => void;
}

const BASE_ROWS: { key: ModKey; mods: ModKey[] }[] = [
  { key: "NO_MOD", mods: [] },
  { key: "HARD_ROCK", mods: ["HARD_ROCK"] },
  { key: "DOUBLE_TIME", mods: ["DOUBLE_TIME"] },
];

const ACC_COLUMNS = [100, 99, 98, 95];

export function QuickPPTable({
  session,
  mode,
  algorithmId,
  client,
  supportsLazerSliderAccuracy = true,
  collapsible = false,
  defaultOpen = true,
  onToggleOpen,
}: QuickPPTableProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(defaultOpen);
  const [hdEnabled, setHdEnabled] = useState<boolean[]>([false, false, false]);

  const toggleHd = (idx: number) => {
    setHdEnabled((prev) => prev.map((v, i) => (i === idx ? !v : v)));
  };

  const rows = useMemo(() => {
    if (collapsible && !open) return [];
    return BASE_ROWS.map((row, idx) => {
      const activeMods: ModKey[] = hdEnabled[idx] ? [...row.mods, "HIDDEN"] : row.mods;
      const bits = bitmaskFromMods(activeMods);
      let diff: DifficultyDto | null = null;
      const pps: number[] = [];
      try {
        diff = session.calculateDifficulty({
          algorithmId,
          mode,
          client,
          mods: bits,
        });
        for (const acc of ACC_COLUMNS) {
          const perf =
            mode === "osu"
              ? (() => {
                  const hits = generateOsuHitResultsFromAccuracy({
                    accuracyPercent: acc,
                    totalObjects: diff.nObjects,
                    misses: 0,
                    useLazerSliderAcc: client === "lazer" && supportsLazerSliderAccuracy,
                    nSliders: diff.nSliders,
                    nLargeTicks: diff.nLargeTicks,
                  });
                  return session.calculatePerformance({
                    algorithmId,
                    mode,
                    client,
                    mods: bits,
                    n300: hits.n300,
                    n100: hits.n100,
                    n50: hits.n50,
                    misses: 0,
                    combo: diff.maxCombo,
                  });
                })()
              : session.calculatePerformance({
                  algorithmId,
                  mode,
                  client,
                  mods: bits,
                  accuracy: acc,
                  misses: 0,
                  combo: diff.maxCombo,
                });
          pps.push(perf.pp);
        }
      } catch {
        // Fallback if mode convert fails on an old algorithm
      }
      return {
        key: row.key,
        hd: hdEnabled[idx],
        diff,
        pps,
      };
    });
  }, [session, mode, algorithmId, client, supportsLazerSliderAccuracy, hdEnabled, collapsible, open]);

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    onToggleOpen?.(next);
  };

  const tableContent = (
    <table className="w-full text-[14px] tabular-nums">
      <thead>
        <tr className="text-xs font-medium text-neutral-300 border-b border-white/10">
          <th className="py-1.5 text-left pl-1 font-medium">Mods</th>
          <th className="py-1.5 text-center font-medium">SR</th>
          {ACC_COLUMNS.map((acc) => (
            <th key={acc} className="py-1.5 text-right pr-1 font-medium">
              {acc}%
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-white/[0.06]">
        {rows.map((r, idx) => (
          <tr key={r.key} className="hover:bg-white/[0.04] transition-colors">
            <td className="py-1.5 pl-1">
              <div className="flex items-center gap-0.5">
                <ModButton
                  mod={r.key}
                  size="sm"
                  active={r.key !== "NO_MOD" || !r.hd}
                  disabled={r.key !== "NO_MOD"}
                  onClick={r.key === "NO_MOD" ? () => toggleHd(idx) : undefined}
                />
                <ModButton
                  mod="HIDDEN"
                  size="sm"
                  active={r.hd}
                  onClick={() => toggleHd(idx)}
                />
              </div>
            </td>
            <td className="py-1.5 text-center">
              <StarBadge diff={r.diff} compact />
            </td>
            {ACC_COLUMNS.map((acc, colIdx) => (
              <td
                key={acc}
                className="py-1.5 pr-1 text-right font-semibold text-neutral-100"
              >
                {r.pps[colIdx] !== undefined
                  ? formatPP(r.pps[colIdx], { digits: 0, suffix: false })
                  : "-"}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );

  if (!collapsible) {
    return <div className="osu-card px-3 py-2">{tableContent}</div>;
  }

  return (
    <div className="osu-card overflow-hidden">
      <button
        type="button"
        onClick={handleToggle}
        className="w-full flex items-center gap-1.5 px-3.5 py-2.5 text-[14px] font-semibold text-neutral-100 hover:bg-white/[0.04] transition"
      >
        {open ? (
          <ChevronDown className="h-4 w-4 text-neutral-300" />
        ) : (
          <ChevronRight className="h-4 w-4 text-neutral-300" />
        )}
        <span>{t.quickPPTableTitle}</span>
      </button>
      {open && <div className="px-3 pb-2.5 pt-0.5">{tableContent}</div>}
    </div>
  );
}
