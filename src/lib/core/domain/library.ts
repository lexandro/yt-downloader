// Könyvtár — az alkalmazás központi fogalma. Saját forrása, célmappája, profilja,
// archívuma és szinkronállapota van. A forrás pontosan egyike: URL-lista vagy playlist.

import type { ProfileOverrides } from "./profile";

export type SourceType = "url-list" | "playlist";

/** A könyvtár összesített állapota a sidebar és a fejléc számára. */
export type LibraryStatus = "up-to-date" | "new-items" | "running" | "error" | "check-needed";

export type Library = {
  /** Stabil, generált azonosító (nem a felhasználói név) — a fájlkötés kulcsa. */
  id: string;
  name: string;
  /** Lucide-ikonnév (lásd `components/Icon.svelte` készlete). */
  icon: string;
  sourceType: SourceType;
  /** Playlist forrás esetén a playlist URL-je; URL-listánál undefined (forrás: sources/<id>.txt). */
  playlistUrl?: string;
  targetFolder: string;
  profileId: string;
  overrides: ProfileOverrides;
  status: LibraryStatus;
  /** Az utoljára frissítéskor talált új, még le nem töltött elemek száma. */
  newCount: number;
  /** ISO-időbélyeg vagy undefined, ha még nem volt ellenőrzés. */
  lastCheck?: string;
  lastSync?: string;
};
