// A teljes alkalmazás-konfiguráció alakja (a config.toml perzisztens tartalma).

import type { GlobalSettings, ToolchainSettings, UpdateSettings } from "../domain/settings";
import type { LibraryConfig } from "../domain/library";
import type { Profile } from "../domain/profile";

/** A jelenlegi konfigurációs séma verziója. Emeléskor migráció kell (lásd migrate.ts). */
export const CURRENT_SCHEMA_VERSION = 1;

export type AppConfig = {
  schemaVersion: number;
  global: GlobalSettings;
  toolchain: ToolchainSettings;
  update: UpdateSettings;
  /** A könyvtárak megjelenítési és alapértelmezett feldolgozási sorrendje (id-k). */
  libraryOrder: string[];
  libraries: LibraryConfig[];
  profiles: Profile[];
};

/** Parse eredménye: siker esetén a config, hiba esetén értelmezhető üzenet. */
export type ConfigParseResult =
  | { ok: true; config: AppConfig; migrated: boolean }
  | { ok: false; error: string; line?: number };
