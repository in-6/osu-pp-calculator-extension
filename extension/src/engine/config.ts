import { DEFAULT_CONFIG, type ExtensionConfig } from "../shared/types";

const STORAGE_KEY = "osuPpCalcConfigV2";

export async function loadConfig(): Promise<ExtensionConfig> {
  try {
    if (typeof chrome !== "undefined" && chrome.storage?.sync) {
      const raw = await chrome.storage.sync.get(STORAGE_KEY);
      const saved = raw?.[STORAGE_KEY];
      if (saved && typeof saved === "object") {
        return { ...DEFAULT_CONFIG, ...saved };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_CONFIG };
}

export async function saveConfigPatch(patch: Partial<ExtensionConfig>): Promise<ExtensionConfig> {
  const current = await loadConfig();
  const next = { ...current, ...patch };
  try {
    if (typeof chrome !== "undefined" && chrome.storage?.sync) {
      await chrome.storage.sync.set({ [STORAGE_KEY]: next });
    }
  } catch {
    // ignore storage errors
  }
  return next;
}
