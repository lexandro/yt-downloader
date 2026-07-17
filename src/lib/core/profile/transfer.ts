// Profil export/import fájlformátum: kis, ember által olvasható JSON
// { kind, name, settings }. Importnál a beállításokat a config-normalizálás
// kényszeríti érvényes alakra (ismeretlen mező kimarad, hiányzó alapértéket kap),
// így sérült/idegen fájlból sem születhet érvénytelen profil.

import type { Profile, ProfileSettings } from "../domain/profile";
import { normalizeProfile } from "../config/normalize-profile";

const KIND = "yt-downloader-profile";

/** Egy profil exportált JSON-szövege (az id és a builtin jelző szándékosan marad ki). */
export function serializeProfileExport(profile: Profile): string {
  return JSON.stringify(
    { kind: KIND, name: profile.name, settings: profile.settings },
    null,
    2,
  );
}

export type ProfileImportResult =
  | { ok: true; name: string; settings: ProfileSettings }
  | { ok: false; error: string };

/** Exportált profil-JSON beolvasása és normalizálása. */
export function parseProfileImport(text: string): ProfileImportResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "A fájl nem érvényes JSON." };
  }
  const r = raw as Record<string, unknown>;
  if (r?.kind !== KIND) {
    return { ok: false, error: "A fájl nem yt-downloader profil-export." };
  }
  const profile = normalizeProfile({ id: "import", name: r.name, settings: r.settings });
  if (!profile) {
    return { ok: false, error: "A profil-adatok nem értelmezhetők." };
  }
  return { ok: true, name: profile.name, settings: profile.settings };
}
