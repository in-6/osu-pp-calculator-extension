import { getMessages } from "../shared/i18n";
import type { ResolvedLanguage } from "../shared/types";

const DB_NAME = "osu-pp-calculator-cache";
const STORE_NAME = "beatmaps";
const DB_VERSION = 1;
export const MAX_CACHE_ENTRIES = 50;
const TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

interface CachedBeatmapEntry {
  beatmapId: number;
  lastUpdated: string | null;
  bytes: ArrayBuffer;
  cachedAt: number;
  lastAccessed: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "beatmapId" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getCachedBeatmap(
  beatmapId: number,
  expectedLastUpdated?: string
): Promise<Uint8Array | null> {
  try {
    const db = await openDb();
    const entry = await new Promise<CachedBeatmapEntry | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(beatmapId);
      req.onsuccess = () => resolve(req.result as CachedBeatmapEntry | undefined);
      req.onerror = () => reject(req.error);
    });
    if (!entry) return null;

    const now = Date.now();
    if (now - entry.cachedAt > TTL_MS) return null;
    if (expectedLastUpdated && entry.lastUpdated && entry.lastUpdated !== expectedLastUpdated) {
      return null;
    }

    // Touch LRU timestamp in background
    const touchTx = db.transaction(STORE_NAME, "readwrite");
    touchTx.objectStore(STORE_NAME).put({ ...entry, lastAccessed: now });

    return new Uint8Array(entry.bytes);
  } catch {
    return null;
  }
}

async function putCachedBeatmap(
  beatmapId: number,
  bytes: Uint8Array,
  lastUpdated?: string
): Promise<void> {
  try {
    const db = await openDb();
    const now = Date.now();
    const copy = bytes.slice().buffer;
    const entry: CachedBeatmapEntry = {
      beatmapId,
      lastUpdated: lastUpdated ?? null,
      bytes: copy,
      cachedAt: now,
      lastAccessed: now,
    };

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put(entry);
      const getAllReq = store.getAll();
      getAllReq.onsuccess = () => {
        const all = getAllReq.result as CachedBeatmapEntry[];
        if (all.length > MAX_CACHE_ENTRIES) {
          all.sort((a, b) => a.lastAccessed - b.lastAccessed);
          const toEvict = all.slice(0, all.length - MAX_CACHE_ENTRIES);
          for (const old of toEvict) {
            store.delete(old.beatmapId);
          }
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal: cache write failure shouldn't break calculation
  }
}

export async function clearBeatmapCache(): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getBeatmapCacheStats(): Promise<{ count: number; totalBytes: number }> {
  try {
    const db = await openDb();
    const all = await new Promise<CachedBeatmapEntry[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as CachedBeatmapEntry[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    const totalBytes = all.reduce((sum, e) => sum + (e.bytes?.byteLength ?? 0), 0);
    return { count: all.length, totalBytes };
  } catch {
    return { count: 0, totalBytes: 0 };
  }
}

export async function fetchBeatmapBytes(
  beatmapId: number,
  opts?: { lastUpdated?: string; forceRefresh?: boolean; lang?: ResolvedLanguage }
): Promise<{ bytes: Uint8Array; fromCache: boolean }> {
  if (!opts?.forceRefresh) {
    const cached = await getCachedBeatmap(beatmapId, opts?.lastUpdated);
    if (cached && cached.byteLength > 0) {
      return { bytes: cached, fromCache: true };
    }
  }

  const url = `https://osu.ppy.sh/osu/${beatmapId}`;
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const resp = await fetch(url, { credentials: "include" });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const buf = await resp.arrayBuffer();
      const bytes = new Uint8Array(buf);
      if (bytes.byteLength > 0) {
        await putCachedBeatmap(beatmapId, bytes, opts?.lastUpdated);
        return { bytes, fromCache: false };
      }
    } catch (err) {
      lastError = err;
    }
  }

  const t = getMessages(opts?.lang ?? "en");
  throw new Error(
    t.errDownloadBeatmap(
      beatmapId,
      lastError instanceof Error ? lastError.message : undefined
    )
  );
}
