// Az effektív letöltési beállítások feloldása egy könyvtárhoz: a profil beállításai,
// felülírva a könyvtár override-jaival. (A globális réteg a célmappa/alapprofil
// kiválasztásában játszik szerepet, nem a per-letöltés opciókban.)

import type { AppConfig } from "./types";
import type { LibraryConfig } from "../domain/library";
import type { ProfileSettings } from "../domain/profile";
import { DEFAULT_PROFILE_SETTINGS } from "./defaults";

export function effectiveSettings(config: AppConfig, library: LibraryConfig): ProfileSettings {
  const profile = config.profiles.find((p) => p.id === library.profileId);
  const base = profile ? profile.settings : DEFAULT_PROFILE_SETTINGS;
  return { ...base, ...library.overrides };
}
