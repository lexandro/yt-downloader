// Forráslista + mentett cache összefésülése egy URL-listás könyvtár betöltésekor.
// Tiszta logika: a cache-ből a végleges (terminális) állapot és a metaadat marad
// meg, minden más „nincs letöltve"-re esik; az azonosítás URL vagy stabil videoId
// szerint történik (átrendezett/átirányított URL-nél is megmarad az állapot).

import type { DownloadState, MediaItem } from "../domain/media";
import { extractYouTubeId } from "../urllist/youtube";

// Betöltéskor megőrzött (nem futásidejű) állapotok.
const PRESERVE: DownloadState[] = ["completed", "skipped", "failed", "missing"];

/** A cache-fájl toleráns beolvasása: sérült/idegen tartalomra üres lista. */
export function parseCacheText(text: string | null): MediaItem[] {
  if (!text) return [];
  try {
    const data: unknown = JSON.parse(text);
    return Array.isArray(data)
      ? data.filter((x): x is MediaItem => typeof (x as MediaItem)?.url === "string")
      : [];
  } catch {
    return [];
  }
}

/** A forrás URL-jei sorrendben, a cache-elt állapot/metaadat visszafésülésével. */
export function mergeSourceWithCache(urls: string[], cached: MediaItem[]): MediaItem[] {
  const byUrl = new Map(cached.map((c) => [c.url, c] as const));
  const byId = new Map(
    cached.filter((c) => c.videoId).map((c) => [c.videoId as string, c] as const),
  );
  return urls.map((url, i) => {
    const vid = extractYouTubeId(url);
    const prev = byUrl.get(url) ?? (vid ? byId.get(vid) : undefined);
    if (!prev) return { order: i + 1, url, title: url, state: "pending" as const };
    const state: DownloadState = PRESERVE.includes(prev.state) ? prev.state : "pending";
    return {
      ...prev,
      order: i + 1,
      url,
      state,
      progress: state === "completed" ? 100 : undefined,
      speed: undefined,
      eta: undefined,
      force: undefined,
    };
  });
}
