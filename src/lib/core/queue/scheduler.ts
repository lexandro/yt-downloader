// Párhuzamos letöltés ütemezőjének TISZTA döntési logikája. Nem indít processzt és nem
// mutál — csak megmondja, mely tételeket KELL most elindítani a limitek és a prioritás
// alapján. A motor (state/downloads) ezt hívja a slotok feltöltésekor.

import type { MediaItem, DownloadState } from "../domain/media";

// Aktívnak számít, ami foglal egy slotot (hálózat vagy utófeldolgozás).
const ACTIVE: DownloadState[] = ["resolving", "downloading", "postProcessing", "writingMetadata"];
// Indíthatónak a felhasználó által sorba tett tétel számít.
const STARTABLE: DownloadState[] = ["queued"];

export type StartItem = { libId: string; order: number };

/** Aktív (slotot foglaló) tételek száma egy listában. */
export function activeCount(items: MediaItem[]): number {
  return items.filter((it) => ACTIVE.includes(it.state)).length;
}

/** Összes aktív tétel az összes könyvtárban. */
export function totalActive(byLib: Record<string, MediaItem[]>): number {
  return Object.values(byLib).reduce((sum, items) => sum + activeCount(items), 0);
}

type Candidate = { libId: string; order: number; priority: number; rank: number };

/**
 * Kiválasztja az MOST elindítandó tételeket a limitek betartásával:
 *  - összes aktív < globalLimit,
 *  - könyvtáranként aktív < perLibLimit,
 *  - sorrend: prioritás csökkenő → `libOrder` szerinti könyvtár-sorrend → tétel `order` növekvő.
 * A `libOrder` a globális feldolgozási sorrend; a benne nem szereplő könyvtárak a végére kerülnek.
 */
export function selectStartable(
  byLib: Record<string, MediaItem[]>,
  globalLimit: number,
  perLibLimit: number,
  libOrder: string[] = Object.keys(byLib),
): StartItem[] {
  const libActive: Record<string, number> = {};
  let globalActive = 0;
  for (const libId of Object.keys(byLib)) {
    const a = activeCount(byLib[libId]);
    libActive[libId] = a;
    globalActive += a;
  }
  let remaining = Math.max(0, globalLimit - globalActive);
  if (remaining === 0) return [];

  const libRank = new Map(libOrder.map((id, i) => [id, i] as const));
  const candidates: Candidate[] = [];
  for (const libId of Object.keys(byLib)) {
    for (const it of byLib[libId]) {
      if (STARTABLE.includes(it.state)) {
        candidates.push({
          libId,
          order: it.order,
          priority: it.priority ?? 0,
          rank: libRank.get(libId) ?? Number.MAX_SAFE_INTEGER,
        });
      }
    }
  }
  candidates.sort((a, b) => b.priority - a.priority || a.rank - b.rank || a.order - b.order);

  const out: StartItem[] = [];
  const libStarted: Record<string, number> = {};
  for (const c of candidates) {
    if (remaining === 0) break;
    const used = libActive[c.libId] + (libStarted[c.libId] ?? 0);
    if (used >= perLibLimit) continue;
    out.push({ libId: c.libId, order: c.order });
    libStarted[c.libId] = (libStarted[c.libId] ?? 0) + 1;
    remaining--;
  }
  return out;
}
