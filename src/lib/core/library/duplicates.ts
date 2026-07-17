// Duplikált média felismerése a könyvtárak KÖZÖTT (és azon belül): ugyanaz a
// videó több könyvtárban/pozícióban. Kulcs a stabil videoId; ha nincs (még nem
// jött metaadat), az URL. Tiszta függvény — a UI a csoportokat listázza.

import type { MediaItem } from "../domain/media";

export type DuplicateEntry = {
  libId: string;
  libName: string;
  order: number;
  title: string;
  state: MediaItem["state"];
};

export type DuplicateGroup = {
  /** videoId vagy URL — a csoport azonosítója. */
  key: string;
  title: string;
  entries: DuplicateEntry[];
};

/** A legalább két helyen szereplő médiatételek csoportjai (cím szerint rendezve). */
export function findDuplicateMedia(
  byLib: Record<string, MediaItem[]>,
  libNames: Record<string, string>,
): DuplicateGroup[] {
  const groups = new Map<string, DuplicateGroup>();
  for (const [libId, items] of Object.entries(byLib)) {
    for (const item of items) {
      const key = item.videoId ?? item.url;
      const group = groups.get(key) ?? { key, title: item.title, entries: [] };
      group.entries.push({
        libId,
        libName: libNames[libId] ?? libId,
        order: item.order,
        title: item.title,
        state: item.state,
      });
      // Ha a csoportcím még nyers URL (nem jött metaadat), a beszédesebb cím nyerjen.
      if (group.title.startsWith("http") && !item.title.startsWith("http")) {
        group.title = item.title;
      }
      groups.set(key, group);
    }
  }
  return [...groups.values()]
    .filter((g) => g.entries.length >= 2)
    .sort((a, b) => a.title.localeCompare(b.title, "hu"));
}
