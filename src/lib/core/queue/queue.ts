// Letöltési várólista tiszta logikája. Az MVP-ben egyszerre egy aktív tétel tölt;
// ezek a függvények döntenek a következő tételről és alkalmazzák a progress-eseményeket.

import type { MediaItem, DownloadState } from "../domain/media";
import type { ProgressEvent } from "../ytdlp/parseProgress";

/** Sorban letölthető állapotok (a felhasználó által indított sor). */
const DOWNLOADABLE: DownloadState[] = ["pending", "queued"];

/** A következő letölthető tétel indexe, vagy -1, ha nincs. */
export function nextQueuedIndex(items: MediaItem[]): number {
  return items.findIndex((it) => DOWNLOADABLE.includes(it.state));
}

/** Van-e éppen aktív (letöltés/utófeldolgozás alatt lévő) tétel. */
export function hasActive(items: MediaItem[]): boolean {
  return items.some((it) =>
    (["resolving", "downloading", "postProcessing", "writingMetadata"] as DownloadState[]).includes(
      it.state,
    ),
  );
}

/** Egy progress-esemény alkalmazása egy tételre (immutábilis). */
export function applyProgressEvent(item: MediaItem, e: ProgressEvent): MediaItem {
  switch (e.kind) {
    case "progress":
      return {
        ...item,
        state: "downloading",
        progress: e.percent,
        speed: e.speed || undefined,
        eta: e.eta || undefined,
      };
    case "phase": {
      const patch = { ...item, state: e.state, speed: undefined, eta: undefined };
      if (e.path) {
        patch.outputPath = e.path;
        patch.filename = e.path.split(/[\\/]/).pop() ?? e.path;
      }
      return patch;
    }
    case "destination": {
      const base = e.path.split(/[\\/]/).pop() ?? e.path;
      return { ...item, outputPath: e.path, filename: base };
    }
    case "skipped":
      return { ...item, state: "skipped" };
    case "error":
      return { ...item, state: "failed", error: e.message };
  }
}

/** Egy tétel állapotának beállítása order alapján (immutábilis). */
export function setState(items: MediaItem[], order: number, patch: Partial<MediaItem>): MediaItem[] {
  return items.map((it) => (it.order === order ? { ...it, ...patch } : it));
}

/** A sikertelen tételek visszatétele a sorba (újrapróbálás). */
export function retryFailed(items: MediaItem[]): MediaItem[] {
  return items.map((it) =>
    it.state === "failed" ? { ...it, state: "queued", error: undefined, progress: undefined } : it,
  );
}

/** Az összes nem-kész tétel sorba állítása (letöltés indítása). A hiányzó fájlokat
 * force-szal állítjuk sorba, hogy az archívum ne hagyja ki őket. */
export function enqueueAll(items: MediaItem[]): MediaItem[] {
  const startable: DownloadState[] = ["pending", "failed", "cancelled"];
  return items.map((it) => {
    if (it.state === "missing") return { ...it, state: "queued", force: true, error: undefined };
    if (startable.includes(it.state)) return { ...it, state: "queued", error: undefined };
    return it;
  });
}

/** Összesítés a lista-eszközsávhoz. */
export function summarize(items: MediaItem[]): {
  active: number;
  queued: number;
  completed: number;
  failed: number;
  missing: number;
} {
  let active = 0;
  let queued = 0;
  let completed = 0;
  let failed = 0;
  let missing = 0;
  for (const it of items) {
    if (["resolving", "downloading", "postProcessing", "writingMetadata"].includes(it.state)) active++;
    else if (["pending", "queued"].includes(it.state)) queued++;
    else if (it.state === "completed" || it.state === "skipped") completed++;
    else if (it.state === "failed") failed++;
    else if (it.state === "missing") missing++;
  }
  return { active, queued, completed, failed, missing };
}
