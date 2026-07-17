// Letöltési várólista tiszta logikája. Az MVP-ben egyszerre egy aktív tétel tölt;
// ezek a függvények döntenek a következő tételről és alkalmazzák a progress-eseményeket.

import type { MediaItem, DownloadState } from "../domain/media";
import type { ProgressEvent } from "../ytdlp/parseProgress";

// A párhuzamos ütemezés (aktív-számlálás, következő tétel kiválasztása) a
// core/queue/scheduler-ben él; itt csak a progress/állapot-átmenetek maradnak.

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
    case "skipped": {
      if (e.path) {
        const base = e.path.split(/[\\/]/).pop() ?? e.path;
        return { ...item, state: "skipped", outputPath: e.path, filename: base };
      }
      return { ...item, state: "skipped" };
    }
    case "error":
      return { ...item, state: "failed", error: e.message };
  }
}

/** Egy tétel állapotának beállítása order alapján (immutábilis). */
export function setState(items: MediaItem[], order: number, patch: Partial<MediaItem>): MediaItem[] {
  return items.map((it) => (it.order === order ? { ...it, ...patch } : it));
}

/** A sikertelen tételek visszatétele a sorba (manuális újrapróbálás — friss számláló). */
export function retryFailed(items: MediaItem[]): MediaItem[] {
  return items.map((it) =>
    it.state === "failed"
      ? { ...it, state: "queued", error: undefined, progress: undefined, attempts: undefined }
      : it,
  );
}

/**
 * Egy sikertelen letöltés utáni patch: ha még a limiten belül van, VISSZA a sorba
 * (auto-retry), különben véglegesen `failed`. Az `attempts` a próbálkozások száma.
 */
export function failurePatch(
  item: MediaItem,
  autoRetryLimit: number,
  error: string,
): Partial<MediaItem> {
  const attempts = (item.attempts ?? 0) + 1;
  if (attempts <= autoRetryLimit) {
    return { state: "queued", attempts, error: undefined, progress: undefined };
  }
  return { state: "failed", attempts, error };
}

// Amit NEM állítunk sorba: aktív, kész, vagy igazolt-meglévő fájlú kihagyott tétel.
const KEEP: DownloadState[] = [
  "resolving",
  "downloading",
  "postProcessing",
  "writingMetadata",
  "completed",
];

/**
 * Letöltés indítása: minden tételt sorba állít, aminek nincs igazoltan meglévő fájlja.
 * A yt-dlp `--no-overwrites` a ténylegesen meglévő fájlokat kihagyja, a törölteket
 * újratölti — így a sorba állítás bőkezű lehet (a fájl-létezés dönt).
 */
export function enqueueAll(items: MediaItem[]): MediaItem[] {
  return items.map((it) => {
    if (KEEP.includes(it.state)) return it;
    // igazoltan meglévő fájlú kihagyott tétel: hagyjuk békén
    if (it.state === "skipped" && it.outputPath) return it;
    return { ...it, state: "queued", error: undefined, attempts: undefined };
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
