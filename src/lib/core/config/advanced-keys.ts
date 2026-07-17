// A haladó (7. szakasz) profil-beállítás kulcsok egy helyen. A UI ez alapján dönti el,
// nyissa-e ki a „Haladó" szekciót (ha a könyvtárnak már van nem-alapértelmezett haladó
// beállítása), és a tesztek is innen veszik a kulcskészletet.

import type { ProfileSettings } from "../domain/profile";
import { DEFAULT_PROFILE_SETTINGS } from "./defaults";
import { valuesEqual } from "./coerce";

export const ADVANCED_KEYS = [
  "cookieSource",
  "cookieBrowser",
  "cookieFile",
  "proxy",
  "rateLimit",
  "retries",
  "sponsorBlock",
  "writeSubtitles",
  "subtitleLangs",
  "embedSubtitles",
  "extraArgs",
  "formatSelector",
  "videoCodec",
  "container",
  "customAudioBitrate",
  "ffmpegArgs",
] as const satisfies readonly (keyof ProfileSettings)[];

/** Igaz, ha bármelyik haladó mező eltér az alapértelmezéstől (a `retries` alapja is számít). */
export function hasAdvancedSettings(s: ProfileSettings): boolean {
  return ADVANCED_KEYS.some((k) => !valuesEqual(s[k], DEFAULT_PROFILE_SETTINGS[k]));
}
