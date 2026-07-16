// Könyvtár — az alkalmazás központi fogalma. Saját forrása, célmappája, profilja,
// archívuma és szinkronállapota van. A forrás pontosan egyike: URL-lista vagy playlist.
//
// LibraryConfig = a config.toml-ba mentett, perzisztens mezők.
// Library = a runtime nézet, amit a UI lát (config + számított/runtime állapot).

import type { ProfileOverrides } from "./profile";

export type SourceType = "url-list" | "playlist";

/** A könyvtár összesített állapota a sidebar és a fejléc számára (runtime, nem mentett). */
export type LibraryStatus = "up-to-date" | "new-items" | "running" | "error" | "check-needed";

/** A config.toml-ban tárolt, perzisztens könyvtár-definíció. */
export type LibraryConfig = {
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
};

/** A UI által látott könyvtár: a perzisztens config kiegészítve a runtime állapottal. */
export type Library = LibraryConfig & {
  status: LibraryStatus;
  /** Az utoljára frissítéskor talált új, még le nem töltött elemek száma. */
  newCount: number;
  /** ISO-időbélyeg vagy undefined, ha még nem volt ellenőrzés. */
  lastCheck?: string;
  lastSync?: string;
};
