// yt-dlp `-o` név-sablon a fájlnév-beállításokból. A tényleges elérési utat a
// buildArguments állítja össze (célmappa + opcionális alkönyvtár + ez a név-sablon).

import type { ProfileSettings } from "../domain/profile";
import type { SourceType } from "../domain/library";

/** A sorszám-mező: playlistnél playlist_index, URL-listánál autonumber. */
function numberField(sourceType: SourceType, width: number): string {
  const field = sourceType === "playlist" ? "playlist_index" : "autonumber";
  return `%(${field})0${width}d`;
}

/** A yt-dlp név-sablon (kiterjesztéssel), sorszámozással és stílussal. */
export function nameTemplate(settings: ProfileSettings, sourceType: SourceType): string {
  const num = numberField(sourceType, settings.numberingWidth);
  const numbered = (rest: string): string => (settings.numbering ? `${num} - ${rest}` : rest);

  let base: string;
  switch (settings.filenameStyle) {
    case "title":
      base = numbered("%(title)s");
      break;
    case "index-title":
      base = `${num} - %(title)s`;
      break;
    case "artist-title":
      base = numbered("%(artist,uploader)s - %(title)s");
      break;
    case "playlist-title":
      base = `%(playlist_index)0${settings.numberingWidth}d - %(title)s`;
      break;
    case "custom": {
      const custom = settings.filenameTemplate.trim() || "%(title)s";
      return custom.includes("%(ext)") ? custom : `${custom}.%(ext)s`;
    }
  }
  return `${base}.%(ext)s`;
}
