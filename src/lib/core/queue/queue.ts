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
    case "phase":
      return { ...item, state: e.state, speed: undefined, eta: undefined };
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

/** Az összes nem-kész tétel sorba állítása (letöltés indítása). */
export function enqueueAll(items: MediaItem[]): MediaItem[] {
  const startable: DownloadState[] = ["pending", "failed", "cancelled"];
  return items.map((it) =>
    startable.includes(it.state) ? { ...it, state: "queued", error: undefined } : it,
  );
}

/** Összesítés a lista-eszközsávhoz. */
export function summarize(items: MediaItem[]): {
  active: number;
  queued: number;
  completed: number;
  failed: number;
} {
  let active = 0;
  let queued = 0;
  let completed = 0;
  let failed = 0;
  for (const it of items) {
    if (["resolving", "downloading", "postProcessing", "writingMetadata"].includes(it.state)) active++;
    else if (["pending", "queued"].includes(it.state)) queued++;
    else if (it.state === "completed" || it.state === "skipped") completed++;
    else if (it.state === "failed") failed++;
  }
  return { active, queued, completed, failed };
}
