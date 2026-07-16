// yt-dlp `-o` név-sablon a fájlnév-beállításokból. A tényleges elérési utat a
// buildArguments állítja össze (célmappa + opcionális alkönyvtár + ez a név-sablon).

import type { ProfileSettings } from "../domain/profile";
import type { SourceType } from "../domain/library";

// A sorszámozáshoz mindig autonumber-t használunk: a tételeket egyesével töltjük
// (--no-playlist), így a playlist_index nem elérhető; a helyes számot a hívó adja
// meg (--autonumber-start = a tétel/playlist-pozíció).
function numberField(width: number): string {
  return `%(autonumber)0${width}d`;
}

/** A yt-dlp név-sablon (kiterjesztéssel), sorszámozással és stílussal. */
// A sourceType-ot a jövőbeli, playlist-specifikus mezőkhöz tartjuk meg.
export function nameTemplate(settings: ProfileSettings, _sourceType: SourceType): string {
  const num = numberField(settings.numberingWidth);
  const numbered = (rest: string): string => (settings.numbering ? `${num} - ${rest}` : rest);

  let base: string;
  switch (settings.filenameStyle) {
    case "title":
      base = numbered("%(title)s");
      break;
    case "index-title":
    case "playlist-title":
      base = `${num} - %(title)s`;
      break;
    case "artist-title":
      base = numbered("%(artist,uploader)s - %(title)s");
      break;
    case "custom": {
      const custom = settings.filenameTemplate.trim() || "%(title)s";
      return custom.includes("%(ext)") ? custom : `${custom}.%(ext)s`;
    }
  }
  return `${base}.%(ext)s`;
}
