// Profil-CRUD tiszta logikája az AppConfig-on. Minden művelet új configot ad vissza
// (nem mutál). Szabályok (a felhasználó döntése szerint):
//  - a beépített profilok VÉDETTEK: nem nevezhetők át, nem szerkeszthetők, nem törölhetők
//    (csak másolhatók egyedi profillá);
//  - használatban lévő profil törlése BLOKKOLT (előbb át kell állítani a könyvtárakat).
// Az id-generálás determinisztikus tesztelhetőség miatt injektált suffixet kap.

import type { AppConfig } from "../config/types";
import type { Profile, ProfileSettings } from "../domain/profile";
import { slugify } from "../library/library-ops";
import { DEFAULT_PROFILE_SETTINGS } from "../config/defaults";

function profileIds(config: AppConfig): string[] {
  return config.profiles.map((p) => p.id);
}

/** Stabil, egyedi profil-azonosító: slug + rövid suffix, ütközésnél számmal bővítve. */
export function generateProfileId(name: string, existingIds: string[], suffix: string): string {
  const base = slugify(name) || "profil";
  let id = `${base}-${suffix}`;
  let n = 2;
  while (existingIds.includes(id)) id = `${base}-${suffix}-${n++}`;
  return id;
}

/** Hány könyvtár hivatkozik erre a profilra. */
export function profileInUseCount(config: AppConfig, id: string): number {
  return config.libraries.filter((l) => l.profileId === id).length;
}

export function createProfile(
  config: AppConfig,
  name: string,
  suffix: string,
): { config: AppConfig; profile: Profile } {
  const id = generateProfileId(name, profileIds(config), suffix);
  const profile: Profile = {
    id,
    name: name.trim() || "Új profil",
    builtin: false,
    settings: { ...DEFAULT_PROFILE_SETTINGS },
  };
  return { config: { ...config, profiles: [...config.profiles, profile] }, profile };
}

/** Importált (már normalizált) profil felvétele egyedi profilként, friss id-val. */
export function importProfile(
  config: AppConfig,
  name: string,
  settings: ProfileSettings,
  suffix: string,
): { config: AppConfig; profile: Profile } {
  const id = generateProfileId(name, profileIds(config), suffix);
  const profile: Profile = {
    id,
    name: name.trim() || "Importált profil",
    builtin: false,
    settings: { ...settings },
  };
  return { config: { ...config, profiles: [...config.profiles, profile] }, profile };
}

/** Bármely profil másolása egyedi (nem beépített) profillá, közvetlenül az eredeti után. */
export function duplicateProfile(
  config: AppConfig,
  id: string,
  suffix: string,
): { config: AppConfig; profile: Profile } | null {
  const src = config.profiles.find((p) => p.id === id);
  if (!src) return null;
  const name = `${src.name} (másolat)`;
  const newId = generateProfileId(name, profileIds(config), suffix);
  const profile: Profile = { id: newId, name, builtin: false, settings: { ...src.settings } };
  const at = config.profiles.findIndex((p) => p.id === id);
  const profiles = [...config.profiles];
  profiles.splice(at + 1, 0, profile);
  return { config: { ...config, profiles }, profile };
}

/** Átnevezés — a beépített profilokon nincs hatása (védett). */
export function renameProfile(config: AppConfig, id: string, name: string): AppConfig {
  return {
    ...config,
    profiles: config.profiles.map((p) =>
      p.id === id && !p.builtin ? { ...p, name: name.trim() || p.name } : p,
    ),
  };
}

/** Beállítások módosítása — a beépített profilokon nincs hatása (védett). */
export function updateProfileSettings(
  config: AppConfig,
  id: string,
  settings: ProfileSettings,
): AppConfig {
  return {
    ...config,
    profiles: config.profiles.map((p) => (p.id === id && !p.builtin ? { ...p, settings } : p)),
  };
}

export type DeleteProfileResult =
  | { ok: true; config: AppConfig }
  | { ok: false; reason: "builtin" | "in-use"; count?: number };

/** Törlés: beépített profil és használatban lévő profil nem törölhető. */
export function deleteProfile(config: AppConfig, id: string): DeleteProfileResult {
  const profile = config.profiles.find((p) => p.id === id);
  if (!profile) return { ok: true, config }; // nincs mit törölni
  if (profile.builtin) return { ok: false, reason: "builtin" };
  const count = profileInUseCount(config, id);
  if (count > 0) return { ok: false, reason: "in-use", count };

  const profiles = config.profiles.filter((p) => p.id !== id);
  // Ha a törölt profil volt az alapértelmezett, essen vissza az első megmaradóra.
  const defaultProfileId =
    config.global.defaultProfileId === id
      ? (profiles[0]?.id ?? "")
      : config.global.defaultProfileId;
  return {
    ok: true,
    config: { ...config, profiles, global: { ...config.global, defaultProfileId } },
  };
}

/** Alapértelmezett profil beállítása (ha a profil létezik). */
export function setDefaultProfile(config: AppConfig, id: string): AppConfig {
  if (!config.profiles.some((p) => p.id === id)) return config;
  return { ...config, global: { ...config.global, defaultProfileId: id } };
}
