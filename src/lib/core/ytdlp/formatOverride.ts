// Egyszeri formátum-felülírás alkalmazása a profil-beállításokra ("újraletöltés
// más formátumban"). Tiszta függvény: a választott presetet rávetíti, és
// semlegesíti azokat a haladó mezőket, amelyek a preset fölé írnának.

import type { ProfileSettings } from "../domain/profile";
import type { FormatOverride } from "../domain/media";

export function applyFormatOverride(
  settings: ProfileSettings,
  override: FormatOverride,
): ProfileSettings {
  return {
    ...settings,
    ...override,
    // A pontos `-f` kifejezés és az egyedi bitráta felülírná a most választott
    // presetet — egyszeri újraletöltésnél a felhasználó friss választása a mérvadó.
    formatSelector: "",
    customAudioBitrate: "",
  };
}
