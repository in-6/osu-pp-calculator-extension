import { useEffect, useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { clearBeatmapCache, getBeatmapCacheStats, MAX_CACHE_ENTRIES } from "../engine/cache";
import { loadConfig, saveConfigPatch } from "../engine/config";
import { getAlgorithms } from "../engine/wasmClient";
import { getMessages, resolveLanguage } from "../shared/i18n";
import {
  DEFAULT_CONFIG,
  type AlgorithmInfo,
  type ClientMode,
  type ExtensionConfig,
  type LanguageSetting,
  type PerfLayoutMode,
} from "../shared/types";

export function OptionsApp() {
  const [config, setConfig] = useState<ExtensionConfig>(DEFAULT_CONFIG);
  const [algorithms, setAlgorithms] = useState<AlgorithmInfo[]>([]);
  const [cacheStats, setCacheStats] = useState<{ count: number; totalBytes: number }>({
    count: 0,
    totalBytes: 0,
  });
  const [statusKey, setStatusKey] = useState<"saved" | "cacheCleared" | null>(null);

  const lang = useMemo(() => resolveLanguage(config.language), [config.language]);
  const t = useMemo(() => getMessages(lang), [lang]);

  useEffect(() => {
    Promise.all([loadConfig(), getAlgorithms(), getBeatmapCacheStats()]).then(
      ([cfg, algos, stats]) => {
        setConfig(cfg);
        setAlgorithms(algos);
        setCacheStats(stats);
      }
    );
  }, []);

  const update = async (patch: Partial<ExtensionConfig>) => {
    const next = await saveConfigPatch(patch);
    setConfig(next);
    setStatusKey("saved");
    setTimeout(() => setStatusKey(null), 1500);
  };

  const handleClearCache = async () => {
    await clearBeatmapCache();
    setCacheStats(await getBeatmapCacheStats());
    setStatusKey("cacheCleared");
    setTimeout(() => setStatusKey(null), 1800);
  };

  const kb = (cacheStats.totalBytes / 1024).toFixed(1);
  const statusText =
    statusKey === "saved"
      ? t.statusSaved
      : statusKey === "cacheCleared"
      ? t.statusCacheCleared
      : null;

  return (
    <div className="min-w-[380px] max-w-[460px] mx-auto p-4 flex flex-col gap-3 text-slate-100">
      <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
        <h1 className="text-base font-bold text-white">{t.optionsTitle}</h1>
        {statusText && (
          <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
            {statusText}
          </span>
        )}
      </div>

      {/* Default Algorithm */}
      <div className="osu-card p-3 flex flex-col gap-1.5">
        <label className="text-xs font-bold text-slate-200">{t.optDefaultAlgorithm}</label>
        <select
          value={config.algorithmId}
          onChange={(e) => update({ algorithmId: Number(e.target.value) })}
          className="rounded-md border border-white/15 bg-[#151822] px-2.5 py-1.5 text-xs font-semibold text-slate-100 outline-none focus:border-sky-400"
        >
          {algorithms.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} — {a.version}
            </option>
          ))}
        </select>
      </div>

      {/* Default Client & Layout */}
      <div className="osu-card p-3 grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-bold text-slate-200">{t.optDefaultClient}</label>
          <select
            value={config.defaultClient}
            onChange={(e) => update({ defaultClient: e.target.value as ClientMode })}
            className="rounded-md border border-white/15 bg-[#151822] px-2 py-1.5 text-xs font-semibold text-slate-100 outline-none focus:border-sky-400"
          >
            <option value="lazer">osu!lazer</option>
            <option value="stable">osu!stable (Classic)</option>
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-bold text-slate-200">{t.optDefaultPerfMode}</label>
          <select
            value={config.defaultPerfMode}
            onChange={(e) => update({ defaultPerfMode: e.target.value as PerfLayoutMode })}
            className="rounded-md border border-white/15 bg-[#151822] px-2 py-1.5 text-xs font-semibold text-slate-100 outline-none focus:border-sky-400"
          >
            <option value="simple">{t.optPerfSimple}</option>
            <option value="advanced">{t.optPerfAdvanced}</option>
          </select>
        </div>
      </div>

      {/* Language Switcher */}
      <div className="osu-card p-3 flex items-center justify-between gap-3">
        <label htmlFor="opt-language" className="text-xs font-bold text-slate-200">
          {t.optLanguage}
        </label>
        <select
          id="opt-language"
          value={config.language}
          onChange={(e) => update({ language: e.target.value as LanguageSetting })}
          className="rounded-md border border-white/15 bg-[#151822] px-2.5 py-1.5 text-xs font-semibold text-slate-100 outline-none focus:border-sky-400"
        >
          <option value="auto">{t.optLanguageAuto}</option>
          <option value="zh">简体中文</option>
          <option value="en">English</option>
        </select>
      </div>

      {/* Quick Table Toggle */}
      <label className="osu-card p-3 flex items-center justify-between cursor-pointer gap-3">
        <div>
          <div className="text-xs font-bold text-slate-200">{t.optShowQuickTable}</div>
          <div className="text-[11px] text-slate-400">{t.optShowQuickTableDesc}</div>
        </div>
        <input
          type="checkbox"
          checked={config.showQuickTable}
          onChange={(e) => update({ showQuickTable: e.target.checked })}
          className="h-4 w-4 accent-sky-400 cursor-pointer shrink-0"
        />
      </label>

      {/* Cache Management */}
      <div className="osu-card p-3 flex items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold text-slate-200">{t.optLocalCacheTitle}</div>
          <div className="text-[11px] text-slate-400 tabular-nums">
            {t.optLocalCacheStats(cacheStats.count, MAX_CACHE_ENTRIES, kb)}
          </div>
        </div>
        <button
          type="button"
          onClick={handleClearCache}
          className="inline-flex items-center gap-1 rounded-md bg-rose-500/20 px-2.5 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/35 transition shrink-0"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>{t.optClearCache}</span>
        </button>
      </div>
    </div>
  );
}
