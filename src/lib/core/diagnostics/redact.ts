// Érzékeny mezők kitakarása a support-csomagba kerülő konfigurációból.
// A proxy (jelszót tartalmazhat az URL-ben), a cookie-fájl útvonala (felhasználónév,
// hitelesítésre utaló hely) és az egyedi argumentumok (bármilyen titkot hordozhatnak)
// SOHA nem kerülnek ki; jelenlétük ténye megmarad, hogy a hibakép értelmezhető legyen.

import type { AppConfig } from "../config/types";
import type { ProfileOverrides } from "../domain/profile";

export const REDACTED = "[ELREJTVE]";

function redactSettings<T extends ProfileOverrides>(s: T): T {
  const out = { ...s };
  if (out.proxy) out.proxy = REDACTED;
  if (out.cookieFile) out.cookieFile = REDACTED;
  if (out.extraArgs && out.extraArgs.length > 0) out.extraArgs = [REDACTED];
  if (out.ffmpegArgs) out.ffmpegArgs = REDACTED;
  return out;
}

/** A konfiguráció támogatás-barát másolata: szerkezet marad, titok nem. */
export function redactConfig(config: AppConfig): AppConfig {
  return {
    ...config,
    profiles: config.profiles.map((p) => ({ ...p, settings: redactSettings(p.settings) })),
    libraries: config.libraries.map((l) => ({ ...l, overrides: redactSettings(l.overrides) })),
  };
}
