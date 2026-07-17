// A könyvtár-beállítások mentésekor csak a profiltól ELTÉRŐ mezőket tároljuk
// override-ként — így a profil módosítása a nem felülírt mezőkre továbbra is hat.

import type { ProfileSettings, ProfileOverrides } from "../domain/profile";
import { valuesEqual } from "./coerce";

/** A szerkesztett és a profil-beállítás közti eltérések (override-halmaz). */
export function diffSettings(edited: ProfileSettings, base: ProfileSettings): ProfileOverrides {
  const out: ProfileOverrides = {};
  for (const key of Object.keys(edited) as (keyof ProfileSettings)[]) {
    if (!valuesEqual(edited[key], base[key])) {
      (out[key] as ProfileSettings[typeof key]) = edited[key];
    }
  }
  return out;
}
