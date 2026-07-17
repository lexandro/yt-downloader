// Nyers (ismeretlen alakú) config-objektum → érvényes AppConfig. Hiányzó mezőket
// alapértelmezéssel tölt, enumokat kényszerít, ismeretlen extra mezőket figyelmen
// kívül hagy (nem dob), és rekonciliálja a sorrendet és a beépített profilokat.

import type { AppConfig } from "./types";
import { CURRENT_SCHEMA_VERSION } from "./types";
import type { GlobalSettings, ToolchainSettings, UpdateSettings, Theme } from "../domain/settings";
import type { LibraryConfig, SourceType } from "../domain/library";
import type { Profile } from "../domain/profile";
import {
  DEFAULT_GLOBAL,
  DEFAULT_TOOLCHAIN,
  DEFAULT_UPDATE,
  BUILTIN_PROFILES,
} from "./defaults";
import { asRecord, bool, int, oneOf, str, strArray, recordArray } from "./coerce";
import { normalizeOverrides, normalizeProfile } from "./normalize-profile";

const THEMES: Theme[] = ["light", "dark", "system"];
const SOURCE_TYPES: SourceType[] = ["url-list", "playlist"];

function normalizeGlobal(raw: unknown): GlobalSettings {
  const r = asRecord(raw);
  return {
    defaultTargetFolder: str(r.defaultTargetFolder, DEFAULT_GLOBAL.defaultTargetFolder),
    defaultProfileId: str(r.defaultProfileId, DEFAULT_GLOBAL.defaultProfileId),
    theme: oneOf(r.theme, THEMES, DEFAULT_GLOBAL.theme),
    concurrentDownloads: int(r.concurrentDownloads, DEFAULT_GLOBAL.concurrentDownloads, 1),
    maxPerLibraryDownloads: int(r.maxPerLibraryDownloads, DEFAULT_GLOBAL.maxPerLibraryDownloads, 0),
    autoRetryFailed: int(r.autoRetryFailed, DEFAULT_GLOBAL.autoRetryFailed, 0),
    fragmentThreads: int(r.fragmentThreads, DEFAULT_GLOBAL.fragmentThreads, 1),
    notifications: bool(r.notifications, DEFAULT_GLOBAL.notifications),
    watchClipboard: bool(r.watchClipboard, DEFAULT_GLOBAL.watchClipboard),
    autoRefreshMinutes: int(r.autoRefreshMinutes, DEFAULT_GLOBAL.autoRefreshMinutes, 0),
    autoRefreshDownload: bool(r.autoRefreshDownload, DEFAULT_GLOBAL.autoRefreshDownload),
  };
}

function normalizeToolchain(raw: unknown): ToolchainSettings {
  const r = asRecord(raw);
  return {
    pythonPath: str(r.pythonPath, DEFAULT_TOOLCHAIN.pythonPath),
    ytDlpPath: str(r.ytDlpPath, DEFAULT_TOOLCHAIN.ytDlpPath),
    ffmpegPath: str(r.ffmpegPath, DEFAULT_TOOLCHAIN.ffmpegPath),
    ffprobePath: str(r.ffprobePath, DEFAULT_TOOLCHAIN.ffprobePath),
  };
}

function normalizeUpdate(raw: unknown): UpdateSettings {
  const r = asRecord(raw);
  return {
    checkOnStartup: bool(r.checkOnStartup, DEFAULT_UPDATE.checkOnStartup),
    channel: str(r.channel, DEFAULT_UPDATE.channel),
  };
}

function normalizeLibrary(raw: unknown): LibraryConfig | null {
  const r = asRecord(raw);
  const id = str(r.id, "");
  if (id === "") return null; // id nélküli könyvtár értelmezhetetlen
  const sourceType = oneOf(r.sourceType, SOURCE_TYPES, "url-list");
  const playlistUrl = typeof r.playlistUrl === "string" ? r.playlistUrl : undefined;
  return {
    id,
    name: str(r.name, id),
    icon: str(r.icon, "music"),
    sourceType,
    ...(sourceType === "playlist" && playlistUrl ? { playlistUrl } : {}),
    targetFolder: str(r.targetFolder, ""),
    profileId: str(r.profileId, DEFAULT_GLOBAL.defaultProfileId),
    overrides: normalizeOverrides(r.overrides),
  };
}

/** A beépített profilok mindig legyenek jelen (a hiányzókat pótoljuk). */
function ensureBuiltins(profiles: Profile[]): Profile[] {
  const present = new Set(profiles.map((p) => p.id));
  const missing = BUILTIN_PROFILES.filter((p) => !present.has(p.id)).map((p) => ({
    ...p,
    settings: { ...p.settings },
  }));
  return [...missing, ...profiles];
}

/** A sorrend csak létező id-kat tartalmazzon; a kimaradt könyvtárak a végére kerülnek. */
function reconcileOrder(order: string[], libraries: LibraryConfig[]): string[] {
  const ids = new Set(libraries.map((l) => l.id));
  const cleaned = order.filter((id) => ids.has(id));
  const seen = new Set(cleaned);
  for (const lib of libraries) if (!seen.has(lib.id)) cleaned.push(lib.id);
  return cleaned;
}

export function normalizeConfig(raw: unknown): AppConfig {
  const r = asRecord(raw);
  const libraries = recordArray(r.libraries)
    .map(normalizeLibrary)
    .filter((l): l is LibraryConfig => l !== null);
  const profiles = ensureBuiltins(
    recordArray(r.profiles)
      .map(normalizeProfile)
      .filter((p): p is Profile => p !== null),
  );
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    global: normalizeGlobal(r.global),
    toolchain: normalizeToolchain(r.toolchain),
    update: normalizeUpdate(r.update),
    libraries,
    libraryOrder: reconcileOrder(strArray(r.libraryOrder), libraries),
    profiles,
  };
}
