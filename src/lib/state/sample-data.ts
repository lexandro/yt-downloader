// PHASE 1 PLACEHOLDER — statikus példaadat a layout-váz megjelenítéséhez.
// A 2. szakaszban a valódi config.toml betöltés (core/config + ipc) váltja le.

import type { Library } from "../core/domain/library";
import type { MediaItem } from "../core/domain/media";

export const SAMPLE_LIBRARIES: Library[] = [
  {
    id: "lib-jazz",
    name: "Jazz válogatás",
    icon: "music",
    sourceType: "url-list",
    targetFolder: "D:\\Zene\\Jazz",
    profileId: "music-collection",
    overrides: {},
    status: "up-to-date",
    newCount: 0,
    lastCheck: "2026-07-16T14:32:00",
  },
  {
    id: "lib-mesek",
    name: "Esti mesék",
    icon: "baby",
    sourceType: "url-list",
    targetFolder: "D:\\Mesék",
    profileId: "audiobook",
    overrides: {},
    status: "new-items",
    newCount: 3,
  },
  {
    id: "lib-hangoskonyv",
    name: "Hangoskönyvek",
    icon: "book-headphones",
    sourceType: "url-list",
    targetFolder: "D:\\Hangoskönyvek",
    profileId: "audiobook",
    overrides: {},
    status: "running",
    newCount: 0,
  },
  {
    id: "lib-oktato",
    name: "Oktatósorozat",
    icon: "graduation-cap",
    sourceType: "playlist",
    playlistUrl: "https://youtube.com/playlist?list=PLx8Kv2",
    targetFolder: "D:\\Videók\\Oktatás",
    profileId: "mp4-compat",
    overrides: {},
    status: "new-items",
    newCount: 2,
  },
  {
    id: "lib-podcast",
    name: "Podcastok",
    icon: "mic",
    sourceType: "playlist",
    playlistUrl: "https://youtube.com/playlist?list=PLpodcast",
    targetFolder: "D:\\Podcast",
    profileId: "podcast",
    overrides: {},
    status: "up-to-date",
    newCount: 0,
  },
];

// [cím, hossz, méret bájtban]
const JAZZ_ROWS: [string, string, number][] = [
  ["Blue in Green — Kind of Blue", "5:37", 13_421_773],
  ["So What — élő felvétel a Village Vanguardból", "9:04", 21_705_523],
  ["Take Five — The Dave Brubeck Quartet", "5:24", 12_897_484],
  ["My Favorite Things — John Coltrane", "13:42", 32_715_571],
  ["Round Midnight — Thelonious Monk", "6:18", 15_099_494],
  ["Autumn Leaves — Cannonball Adderley", "11:00", 26_319_257],
];

function jazzItem([title, duration, sizeBytes]: [string, string, number], i: number): MediaItem {
  const shortTitle = title.split(" — ")[0];
  const num = String(i + 1).padStart(2, "0");
  return {
    order: i + 1,
    title,
    url: `https://youtube.com/watch?v=jazz${i}`,
    videoId: `jazz${i}`,
    duration,
    state: "completed",
    format: "MP3",
    quality: "320 kb/s",
    filename: `${num} - ${shortTitle}.mp3`,
    sizeBytes,
  };
}

export const SAMPLE_ITEMS: Record<string, MediaItem[]> = {
  "lib-jazz": JAZZ_ROWS.map(jazzItem),
};
