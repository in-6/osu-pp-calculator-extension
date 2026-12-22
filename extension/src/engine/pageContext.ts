import { getMessages } from "../shared/i18n";
import { extractPageContextFromHtml, parseOsuUrl } from "../shared/pageParser";
import type { PageContext, ResolvedLanguage } from "../shared/types";

/**
 * Resolve the active osu.ppy.sh tab into either a beatmap page or score page context.
 * First asks the injected content script (instant DOM read); if unavailable (e.g. tab opened
 * before installing extension or after SPA navigation), falls back to fetching the tab URL
 * using the browser's own session cookies.
 */
export async function resolveActiveTabContext(
  lang: ResolvedLanguage = "en"
): Promise<{
  context: PageContext | null;
  url: string;
}> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = tab?.url ?? "";
  const urlInfo = parseOsuUrl(url);
  if (!urlInfo || tab?.id === undefined) {
    return { context: null, url };
  }

  // 1. Fast path: ask content script in the active tab
  try {
    const resp = await chrome.tabs.sendMessage(tab.id, { action: "PARSE_OSU_PAGE" });
    if (resp?.status === "SUCCESS" && resp.data) {
      return { context: resp.data as PageContext, url };
    }
  } catch {
    // Content script not yet injected on this tab; fall through to direct fetch
  }

  // 2. Fallback path: fetch page HTML with browser credentials
  const t = getMessages(lang);
  const fetchUrl = url.split("#")[0];
  const resp = await fetch(fetchUrl, { credentials: "include" });
  if (!resp.ok) {
    throw new Error(t.errReadPageHttp(resp.status));
  }
  const html = await resp.text();
  const ctx = extractPageContextFromHtml(html, url);
  if (!ctx) {
    throw new Error(t.errParsePage);
  }
  return { context: ctx, url };
}
