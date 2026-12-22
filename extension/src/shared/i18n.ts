import type { LanguageSetting, ResolvedLanguage } from "./types";

export interface Messages {
  // Header
  algorithmVersion: string;
  algoLatestTag: string;
  refreshBeatmapTooltip: string;
  settingsTooltip: string;
  ariaRefreshBeatmap: string;
  ariaSettings: string;
  ariaSelectAlgorithm: string;

  // Loading / Unsupported / Error
  loadingMessages: readonly [string, string, string];
  unsupportedTitle: string;
  unsupportedDescBefore: string;
  unsupportedDescMid: string;
  unsupportedDescAfter: string;
  loadFailedTitle: string;
  retry: string;
  errDownloadBeatmap: (beatmapId: number, reason?: string) => string;
  errReadPageHttp: (status: number) => string;
  errParsePage: string;

  // Main calculator & components
  ariaClientRules: string;
  ariaIncrease: string;
  ariaDecrease: string;
  revertChanges: string;
  revertChangesTitle: string;
  resetClockRateTitle: string;
  resetToScoreTitle: string;
  resetToFcTitle: string;
  csrComboWarnSimple: string;
  csrComboWarnAdvanced: string;
  auto300Tooltip: string;
  autoPrimaryHitTooltip: string;
  legacyScorePlaceholder: string;
  legacyScoreTooltipActive: string;
  legacyScoreTooltipAlgoUnsupported: string;
  legacyScoreTooltipNeedStable: string;
  lazerSliderTooltipAlgoUnsupported: string;
  lazerSliderTooltipNeedLazer: string;
  effMissEffective: string;
  effMissComboEst: string;
  effMissScoreEst: string;
  effMissAimSliderBreaks: string;
  quickPPTableTitle: string;

  // Options page
  optionsTitle: string;
  statusSaved: string;
  statusCacheCleared: string;
  optDefaultAlgorithm: string;
  optDefaultClient: string;
  optDefaultPerfMode: string;
  optPerfSimple: string;
  optPerfAdvanced: string;
  optLanguage: string;
  optLanguageAuto: string;
  optShowQuickTable: string;
  optShowQuickTableDesc: string;
  optLocalCacheTitle: string;
  optLocalCacheStats: (count: number, max: number, kb: string) => string;
  optClearCache: string;
}

export const MESSAGES: Record<ResolvedLanguage, Messages> = {
  zh: {
    algorithmVersion: "算法版本",
    algoLatestTag: "2026-07 (最新)",
    refreshBeatmapTooltip: "重新拉取 .osu",
    settingsTooltip: "扩展设置与缓存管理",
    ariaRefreshBeatmap: "刷新谱面",
    ariaSettings: "设置",
    ariaSelectAlgorithm: "选择 PP 算法版本",

    loadingMessages: [
      "少女祈祷中...",
      "正在摧毁pp系统...",
      "正在Choke bp1...",
    ],
    unsupportedTitle: "请打开 osu! 谱面或成绩页面",
    unsupportedDescBefore: "支持 ",
    unsupportedDescMid: " 与 ",
    unsupportedDescAfter: "",
    loadFailedTitle: "加载失败",
    retry: "重试",
    errDownloadBeatmap: (id, reason) =>
      `下载谱面 /osu/${id} 失败${reason ? `: ${reason}` : ""}`,
    errReadPageHttp: (status) =>
      `无法读取当前 osu! 页面 (HTTP ${status})，请刷新页面后重试`,
    errParsePage: "未能从当前页面解析到谱面或成绩数据，请刷新页面后重试",

    ariaClientRules: "客户端规则",
    ariaIncrease: "增加",
    ariaDecrease: "减少",
    revertChanges: "还原成绩",
    revertChangesTitle: "恢复为该成绩的原始参数",
    resetClockRateTitle: "重置为 Mod 默认倍速",
    resetToScoreTitle: "还原为成绩参数",
    resetToFcTitle: "重置为 100% FC",
    csrComboWarnSimple: "受 CSR 影响，单独调整 Combo 可能不会明显改变 PP。",
    csrComboWarnAdvanced: "受 CSR 影响，单改 Combo 可能不改变 PP。",
    auto300Tooltip: "根据总物件数自动反推",
    autoPrimaryHitTooltip: "自动根据其余判定计算",
    legacyScorePlaceholder: "可选总分",
    legacyScoreTooltipActive: "Stable 总分（Legacy Total Score），用于估算滑条断连数",
    legacyScoreTooltipAlgoUnsupported: "仅 2025-10 / 2026-07 算法支持",
    legacyScoreTooltipNeedStable: "切换至 Stable 后生效",
    lazerSliderTooltipAlgoUnsupported: "当前算法 (Pre-CSR) 不支持 Lazer 滑条精度",
    lazerSliderTooltipNeedLazer: "切换至 Lazer 后生效",
    effMissEffective: "有效 Miss 数",
    effMissComboEst: "Combo 估算 Miss",
    effMissScoreEst: "Score 估算 Miss",
    effMissAimSliderBreaks: "估测 Aim 滑条断连",
    quickPPTableTitle: "常见 Mod FC 速查表",

    optionsTitle: "osu! PP Calculator 设置",
    statusSaved: "已保存设置",
    statusCacheCleared: "已清空本地谱面缓存",
    optDefaultAlgorithm: "默认 PP 算法版本",
    optDefaultClient: "默认客户端规则",
    optDefaultPerfMode: "osu!std 默认输入模式",
    optPerfSimple: "Simple (Acc / Combo)",
    optPerfAdvanced: "Advanced (判定 / 滑条)",
    optLanguage: "界面语言",
    optLanguageAuto: "跟随浏览器",
    optShowQuickTable: "默认展开常见 Mod 速查表",
    optShowQuickTableDesc: "在 osu!std 底部展示 NM / HR / DT 的 100%~95% FC 速查表",
    optLocalCacheTitle: "本地谱面缓存 (IndexedDB LRU)",
    optLocalCacheStats: (count, max, kb) =>
      `已缓存 ${count} / ${max} 张谱面 · 约 ${kb} KB`,
    optClearCache: "清空缓存",
  },
  en: {
    algorithmVersion: "Algorithm Version",
    algoLatestTag: "2026-07 (Latest)",
    refreshBeatmapTooltip: "Re-pull .osu file",
    settingsTooltip: "Extension Settings",
    ariaRefreshBeatmap: "Refresh beatmap",
    ariaSettings: "Settings",
    ariaSelectAlgorithm: "Select PP algorithm version",

    loadingMessages: [
      "Girls are praying...",
      "Destroying PP system...",
      "Choking bp1...",
    ],
    unsupportedTitle: "Please open osu! map or score page.",
    unsupportedDescBefore: "Both ",
    unsupportedDescMid: " and ",
    unsupportedDescAfter: " are supported.",
    loadFailedTitle: "Failed to load",
    retry: "Retry",
    errDownloadBeatmap: (id, reason) =>
      `Failed to download beatmap /osu/${id}${reason ? `: ${reason}` : ""}`,
    errReadPageHttp: (status) =>
      `Unable to read current osu! page (HTTP ${status}). Please refresh and try again.`,
    errParsePage:
      "Could not parse beatmap or score data from this page. Please refresh and try again.",

    ariaClientRules: "Client rules",
    ariaIncrease: "Increase",
    ariaDecrease: "Decrease",
    revertChanges: "Revert changes",
    revertChangesTitle: "Reset to the original parameters of the score",
    resetClockRateTitle: "Reset to default multiplier of the mod.",
    resetToScoreTitle: "Revert to original score",
    resetToFcTitle: "Reset to 100% FC",
    csrComboWarnSimple: "Due to CSR, changing Combo alone may not significantly change PP.",
    csrComboWarnAdvanced: "Due to CSR, changing Combo alone may not change PP.",
    auto300Tooltip: "Calculated automatically from total objects",
    autoPrimaryHitTooltip: "Calculated automatically from other hit counts",
    legacyScorePlaceholder: "Optional",
    legacyScoreTooltipActive:
      "Stable total score (Legacy Total Score), used to estimate slider breaks",
    legacyScoreTooltipAlgoUnsupported: "Only supported on 2025-10 / 2026-07 algorithms",
    legacyScoreTooltipNeedStable: "Switch to Stable to enable",
    lazerSliderTooltipAlgoUnsupported:
      "Current algorithm (Pre-CSR) does not support Lazer slider accuracy",
    lazerSliderTooltipNeedLazer: "Switch to Lazer to enable",
    effMissEffective: "Effective Misses",
    effMissComboEst: "Combo-est. Misses",
    effMissScoreEst: "Score-est. Misses",
    effMissAimSliderBreaks: "Est. Aim Slider Breaks",
    quickPPTableTitle: "Quick PP Table",

    optionsTitle: "osu! PP Calculator Settings",
    statusSaved: "Settings saved",
    statusCacheCleared: "Local beatmap cache cleared",
    optDefaultAlgorithm: "Default PP Algorithm",
    optDefaultClient: "Default Client",
    optDefaultPerfMode: "Default osu!std Input Mode",
    optPerfSimple: "Simple (Acc / Combo)",
    optPerfAdvanced: "Advanced (Hits / Sliders)",
    optLanguage: "Language",
    optLanguageAuto: "Follow Browser",
    optShowQuickTable: "Expand Quick PP Table by Default",
    optShowQuickTableDesc:
      "Show NM / HR / DT 100%–95% FC table at the bottom of osu!std",
    optLocalCacheTitle: "Local Beatmap Cache (IndexedDB LRU)",
    optLocalCacheStats: (count, max, kb) =>
      `${count} / ${max} beatmaps cached · ~${kb} KB`,
    optClearCache: "Clear Cache",
  },
};

export function detectBrowserLanguage(overrideLocale?: string): ResolvedLanguage {
  const raw =
    overrideLocale ??
    (typeof chrome !== "undefined" && chrome.i18n?.getUILanguage
      ? chrome.i18n.getUILanguage()
      : typeof navigator !== "undefined"
      ? navigator.language
      : "en");
  return String(raw || "").toLowerCase().startsWith("zh") ? "zh" : "en";
}

export function resolveLanguage(
  setting: LanguageSetting | undefined,
  overrideLocale?: string
): ResolvedLanguage {
  if (setting === "zh" || setting === "en") return setting;
  return detectBrowserLanguage(overrideLocale);
}

export function getMessages(lang: ResolvedLanguage): Messages {
  return MESSAGES[lang];
}
