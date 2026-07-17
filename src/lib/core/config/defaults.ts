// Alapértelmezett konfiguráció és a beépített profilok. Ezek töltik ki a hiányzó
// mezőket a normalizálás során, és ez az újonnan létrehozott adatkönyvtár kiindulása.

import type { GlobalSettings, ToolchainSettings, UpdateSettings } from "../domain/settings";
import type { Profile, ProfileSettings } from "../domain/profile";
import type { AppConfig } from "./types";
import { CURRENT_SCHEMA_VERSION } from "./types";

export const DEFAULT_GLOBAL: GlobalSettings = {
  defaultTargetFolder: "",
  defaultProfileId: "music-collection",
  theme: "system",
  concurrentDownloads: 1,
  maxPerLibraryDownloads: 0,
  autoRetryFailed: 0,
  fragmentThreads: 4,
  notifications: true,
  watchClipboard: false,
  autoRefreshMinutes: 0,
  autoRefreshDownload: false,
};

export const DEFAULT_TOOLCHAIN: ToolchainSettings = {
  pythonPath: "",
  ytDlpPath: "",
  ffmpegPath: "",
  ffprobePath: "",
};

export const DEFAULT_UPDATE: UpdateSettings = {
  checkOnStartup: true,
  channel: "stable",
};

export const DEFAULT_PROFILE_SETTINGS: ProfileSettings = {
  contentType: "audio",
  audioFormat: "mp3",
  audioQuality: "best",
  videoQuality: "best",
  filenameStyle: "index-title",
  filenameTemplate: "",
  numbering: true,
  numberingStart: 1,
  numberingWidth: 3,
  windowsSafeName: true,
  maxFilenameLen: 120,
  album: "",
  usePlaylistAsAlbum: false,
  embedMetadata: true,
  embedThumbnail: true,
  thumbnailAsJpg: true,
  splitChapters: false,
  skipExisting: true,
  subfolderTemplate: "",
  cookieSource: "none",
  cookieBrowser: "",
  cookieFile: "",
  proxy: "",
  rateLimit: "",
  retries: 10,
  sponsorBlock: "off",
  writeSubtitles: false,
  subtitleLangs: "en",
  embedSubtitles: false,
  extraArgs: [],
  formatSelector: "",
  videoCodec: "any",
  container: "auto",
  customAudioBitrate: "",
  ffmpegArgs: "",
};

function profile(id: string, name: string, overrides: Partial<ProfileSettings>): Profile {
  return { id, name, builtin: true, settings: { ...DEFAULT_PROFILE_SETTINGS, ...overrides } };
}

/** A design 08. képernyőjén szereplő beépített profilok. */
export const BUILTIN_PROFILES: Profile[] = [
  profile("music-collection", "Zenei gyűjtemény", { contentType: "audio", audioFormat: "mp3" }),
  profile("best-video", "Legjobb videó", { contentType: "video", videoQuality: "best" }),
  profile("mp4-compat", "Kompatibilis MP4", { contentType: "video", videoQuality: "mp4-compat" }),
  profile("small-video", "Kis méretű videó", { contentType: "video", videoQuality: "small" }),
  profile("podcast", "Podcast / hangoskönyv", {
    contentType: "audio",
    audioFormat: "m4a",
    usePlaylistAsAlbum: true,
  }),
];

/** Üres, de érvényes kiinduló konfiguráció (nincs még könyvtár). */
export function emptyConfig(): AppConfig {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    global: { ...DEFAULT_GLOBAL },
    toolchain: { ...DEFAULT_TOOLCHAIN },
    update: { ...DEFAULT_UPDATE },
    libraryOrder: [],
    libraries: [],
    profiles: BUILTIN_PROFILES.map((p) => ({ ...p, settings: { ...p.settings } })),
  };
}
