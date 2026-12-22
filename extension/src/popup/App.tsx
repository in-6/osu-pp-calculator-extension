import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchBeatmapBytes } from "../engine/cache";
import { loadConfig, saveConfigPatch } from "../engine/config";
import { resolveActiveTabContext } from "../engine/pageContext";
import { BeatmapCalcSession, getAlgorithms } from "../engine/wasmClient";
import { getMessages, resolveLanguage } from "../shared/i18n";
import { I18nContext } from "../shared/i18nContext";
import {
  DEFAULT_CONFIG,
  type AlgorithmInfo,
  type BeatmapInfoDto,
  type ClientMode,
  type ExtensionConfig,
  type PageContext,
  type PerfLayoutMode,
} from "../shared/types";
import { Header } from "./components/Header";
import { OsuCalculator } from "./components/OsuCalculator";
import { OtherModeCalculator } from "./components/OtherModeCalculators";

// Immediate metadata fallback so Header + algorithm selector render on frame 1 before WASM init
const FALLBACK_ALGORITHMS: AlgorithmInfo[] = [
  {
    id: 20260706,
    name: "REWORK_20260706",
    version: "rework-20260706-9a073d2",
    details: "",
    isDefault: true,
    supportsLazerSliderAccuracy: true,
    supportsStructuredMods: true,
    supportsReadingSkill: true,
    supportsLegacyTotalScore: true,
  },
  {
    id: 20251000,
    name: "REWORK_202510",
    version: "rework-202510-rosu-pp-4.0.1",
    details: "",
    isDefault: false,
    supportsLazerSliderAccuracy: true,
    supportsStructuredMods: true,
    supportsReadingSkill: false,
    supportsLegacyTotalScore: true,
  },
  {
    id: 20250200,
    name: "REWORK_202502",
    version: "rework-202502-rosu-pp-3.1.0",
    details: "",
    isDefault: false,
    supportsLazerSliderAccuracy: true,
    supportsStructuredMods: true,
    supportsReadingSkill: false,
    supportsLegacyTotalScore: false,
  },
  {
    id: 20241100,
    name: "REWORK_202411",
    version: "rework-202411-rosu-pp-2.0.0",
    details: "",
    isDefault: false,
    supportsLazerSliderAccuracy: true,
    supportsStructuredMods: true,
    supportsReadingSkill: false,
    supportsLegacyTotalScore: false,
  },
  {
    id: 20221000,
    name: "PRECSR_202210",
    version: "precsr-202210-rosu-pp-1.0.0",
    details: "",
    isDefault: false,
    supportsLazerSliderAccuracy: false,
    supportsStructuredMods: false,
    supportsReadingSkill: false,
    supportsLegacyTotalScore: false,
  },
];

interface LoadedEngine {
  beatmapId: number;
  session: BeatmapCalcSession;
  baseInfo: BeatmapInfoDto;
}

function LoadingBody({ message }: { message: string }) {
  return (
    <div className="min-h-[340px] flex flex-col items-center justify-center gap-4 text-neutral-300">
      <div className="flex items-center gap-2.5" aria-hidden="true">
        <span className="osu-loader-dot" style={{ animationDelay: "-0.32s" }} />
        <span className="osu-loader-dot" style={{ animationDelay: "-0.16s" }} />
        <span className="osu-loader-dot" style={{ animationDelay: "0s" }} />
      </div>
      <span className="text-[14px] font-medium text-neutral-300/90">{message}</span>
    </div>
  );
}

export function App() {
  const [config, setConfig] = useState<ExtensionConfig>(DEFAULT_CONFIG);
  const [algorithms, setAlgorithms] = useState<AlgorithmInfo[]>(FALLBACK_ALGORITHMS);
  const [pageContext, setPageContext] = useState<PageContext | null>(null);
  const [engine, setEngine] = useState<LoadedEngine | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMsgIdx] = useState(() => Math.floor(Math.random() * 3));
  const [refreshing, setRefreshing] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lang = useMemo(() => resolveLanguage(config.language), [config.language]);
  const t = useMemo(() => getMessages(lang), [lang]);
  const i18nValue = useMemo(() => ({ lang, t }), [lang, t]);

  const loadAll = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    setUnsupported(false);

    try {
      // Stage 1: Load config first (~1ms) so language is known before fetching/errors
      const cfg = await loadConfig();
      setConfig(cfg);
      const resolvedLang = resolveLanguage(cfg.language);

      const tabRes = await resolveActiveTabContext(resolvedLang);

      if (!tabRes.context) {
        setPageContext(null);
        setUnsupported(true);
        setEngine((prev) => {
          prev?.session.free();
          return null;
        });
        return;
      }

      // Immediately render Header with beatmap cover/title while .osu & WASM load below
      const ctx = tabRes.context;
      setPageContext(ctx);

      // Stage 2: Load WASM algorithms + fetch .osu bytes in parallel
      const [algos, beatmapRes] = await Promise.all([
        getAlgorithms(),
        fetchBeatmapBytes(ctx.header.beatmapId, {
          lastUpdated: ctx.header.lastUpdated,
          forceRefresh,
          lang: resolvedLang,
        }),
      ]);

      setAlgorithms(algos);
      const session = await BeatmapCalcSession.create(beatmapRes.bytes);
      const baseInfo = session.baseInfo(ctx.header.mode);

      setEngine((prev) => {
        prev?.session.free();
        return {
          beatmapId: ctx.header.beatmapId,
          session,
          baseInfo,
        };
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll(false);
    const onStorageChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string
    ) => {
      if (areaName === "sync" && changes.osuPpCalcConfigV2?.newValue) {
        setConfig((prev) => ({ ...prev, ...changes.osuPpCalcConfigV2.newValue }));
      }
    };
    chrome.storage?.onChanged?.addListener(onStorageChange);
    return () => {
      chrome.storage?.onChanged?.removeListener(onStorageChange);
      setEngine((prev) => {
        prev?.session.free();
        return null;
      });
    };
  }, [loadAll]);

  const handleAlgorithmChange = async (id: number) => {
    const next = await saveConfigPatch({ algorithmId: id });
    setConfig(next);
  };

  const handleQuickTableToggle = async (open: boolean) => {
    const next = await saveConfigPatch({ showQuickTable: open });
    setConfig(next);
  };

  const handleClientPersist = async (defaultClient: ClientMode) => {
    const next = await saveConfigPatch({ defaultClient });
    setConfig(next);
  };

  const handlePerfModePersist = async (defaultPerfMode: PerfLayoutMode) => {
    const next = await saveConfigPatch({ defaultPerfMode });
    setConfig(next);
  };

  const handleOpenSettings = () => {
    if (chrome.runtime?.openOptionsPage) {
      chrome.runtime.openOptionsPage();
    }
  };

  if (unsupported) {
    return (
      <I18nContext.Provider value={i18nValue}>
        <div className="w-[380px] flex flex-col items-center justify-center gap-2.5 bg-[#24272d] p-6 text-center">
          <img src="./assets/icons/icon_128.png" alt="icon" className="h-10 w-10 opacity-85" />
          <div className="text-[15px] font-bold text-white">{t.unsupportedTitle}</div>
          <p className="text-[13px] text-neutral-300 leading-relaxed">
            {t.unsupportedDescBefore}
            <code className="text-sky-300">osu.ppy.sh/beatmapsets/...</code>
            {t.unsupportedDescMid}
            <code className="text-sky-300">osu.ppy.sh/scores/...</code>
            {t.unsupportedDescAfter}
          </p>
        </div>
      </I18nContext.Provider>
    );
  }

  const activeAlgo =
    algorithms.find((a) => a.id === config.algorithmId) ?? algorithms[0];
  const score = pageContext?.kind === "score" ? pageContext.score : undefined;

  return (
    <I18nContext.Provider value={i18nValue}>
      <div className="w-[440px] min-h-[480px] flex flex-col bg-[#24272d] text-neutral-100">
        {pageContext ? (
          <Header
            header={pageContext.header}
            algorithms={algorithms}
            algorithmId={activeAlgo.id}
            onAlgorithmChange={handleAlgorithmChange}
            onRefresh={() => loadAll(true)}
            onOpenSettings={handleOpenSettings}
            refreshing={refreshing}
          />
        ) : (
          <div className="h-[136px] bg-[#1a1c22]" />
        )}

        <main
          className="flex-1 flex flex-col gap-2 p-2 bg-repeat"
          style={{ backgroundImage: "url('./assets/bg-pattern.png')" }}
        >
          {error ? (
            <div className="min-h-[340px] flex flex-col items-center justify-center gap-3 p-6 text-center">
              <div className="text-[15px] font-bold text-rose-300">{t.loadFailedTitle}</div>
              <p className="text-[13px] text-neutral-200 leading-relaxed break-words">
                {error}
              </p>
              <button
                type="button"
                onClick={() => loadAll(true)}
                className="rounded-md bg-sky-500/30 px-3.5 py-1.5 text-[13px] font-bold text-sky-200 hover:bg-sky-500/45 transition"
              >
                {t.retry}
              </button>
            </div>
          ) : !pageContext || !engine || (loading && !engine) ? (
            <LoadingBody message={t.loadingMessages[loadingMsgIdx]} />
          ) : pageContext.header.mode === "osu" ? (
            <OsuCalculator
              key={`${pageContext.header.beatmapId}-${score?.scoreId ?? "map"}`}
              session={engine.session}
              baseInfo={engine.baseInfo}
              algorithm={activeAlgo}
              defaultClient={config.defaultClient}
              defaultPerfMode={config.defaultPerfMode}
              showQuickTable={config.showQuickTable}
              onClientPersist={handleClientPersist}
              onPerfModePersist={handlePerfModePersist}
              onQuickTableToggle={handleQuickTableToggle}
              score={score}
            />
          ) : (
            <OtherModeCalculator
              key={`${pageContext.header.beatmapId}-${pageContext.header.mode}-${score?.scoreId ?? "map"}`}
              session={engine.session}
              baseInfo={engine.baseInfo}
              mode={pageContext.header.mode}
              algorithm={activeAlgo}
              score={score}
            />
          )}
        </main>
      </div>
    </I18nContext.Provider>
  );
}
