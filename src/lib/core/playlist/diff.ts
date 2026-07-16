// Playlist-diff: a friss (flat) playlist bejegyzéseket összeveti a korábbi cache-elt
// tételekkel, és eldönti, mi új / már letöltött / eltávolított / nem elérhető.
// Tiszta függvény, teljes tesztlefedettséggel (a playlist-cache elvesztése ne okozzon
// tömeges újraletöltést — a letöltött állapotot a cache őrzi).

import type { MediaItem, DownloadState } from "../domain/media";
import { formatDuration } from "../format/duration";

/** A Rust fetch_playlist könnyített (flat) kimenetének egy eleme. */
export type PlaylistEntry = {
  id: string;
  url: string;
  title: string;
  durationSeconds: number | null;
  /** false, ha a bejegyzés privát/törölt/nem elérhető. */
  available: boolean;
};

export type PlaylistDiff = {
  /** A megjelenítendő lista a playlist aktuális sorrendjében. */
  items: MediaItem[];
  /** Új, még le nem töltött (letölthető) elemek száma. */
  newCount: number;
  /** Korábban ismert, de a playlistből eltűnt elemek száma. */
  removedCount: number;
  /** A playlistben priváttá/törötté vált elemek száma. */
  unavailableCount: number;
};

// A cache-ből megőrzött (nem futásidejű) állapotok.
const KEPT: DownloadState[] = ["completed", "skipped", "missing", "failed"];

export function diffPlaylist(entries: PlaylistEntry[], cached: MediaItem[]): PlaylistDiff {
  const cachedById = new Map(cached.filter((c) => c.videoId).map((c) => [c.videoId as string, c]));
  const present = new Set<string>();
  let newCount = 0;
  let unavailableCount = 0;

  const items: MediaItem[] = entries.map((e, i) => {
    present.add(e.id);
    const order = i + 1;
    const duration = e.durationSeconds != null ? formatDuration(e.durationSeconds) : undefined;
    const prev = cachedById.get(e.id);

    if (!e.available) {
      unavailableCount++;
      return {
        order,
        url: e.url,
        videoId: e.id,
        title: e.title || "(nem elérhető)",
        state: "failed",
        error: "A videó nem érhető el (privát vagy törölt).",
      };
    }

    if (prev) {
      const state: DownloadState = KEPT.includes(prev.state) ? prev.state : "pending";
      if (state === "pending") newCount++;
      return {
        ...prev,
        order,
        url: e.url,
        videoId: e.id,
        title: e.title || prev.title,
        duration: duration ?? prev.duration,
        state,
      };
    }

    newCount++;
    return { order, url: e.url, videoId: e.id, title: e.title, duration, state: "pending" };
  });

  const removedCount = cached.filter((c) => c.videoId && !present.has(c.videoId)).length;
  return { items, newCount, removedCount, unavailableCount };
}
