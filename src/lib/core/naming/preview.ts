// Ember által olvasható fájlnév-előnézet a beállításokból (a Beállítások modálhoz).
// Nem a valódi yt-dlp kimenet, hanem egy szemléltető példa mintaadatokkal.

import type { ProfileSettings, AudioFormat } from "../domain/profile";
import { sanitizeWindowsFilename, formatIndex } from "./filename";

const SAMPLE_TITLE = "Példa cím";
const SAMPLE_ARTIST = "Előadó";

const AUDIO_EXT: Record<AudioFormat, string> = {
  mp3: "mp3",
  m4a: "m4a",
  opus: "opus",
  original: "webm",
};

export function filenamePreview(settings: ProfileSettings): string {
  const ext = settings.contentType === "audio" ? AUDIO_EXT[settings.audioFormat] : "mp4";
  const num = settings.numbering
    ? `${formatIndex(settings.numberingStart, settings.numberingWidth)} - `
    : "";

  let base: string;
  switch (settings.filenameStyle) {
    case "artist-title":
      base = `${num}${SAMPLE_ARTIST} - ${SAMPLE_TITLE}`;
      break;
    case "index-title":
    case "playlist-title":
      base = `${formatIndex(settings.numberingStart, settings.numberingWidth)} - ${SAMPLE_TITLE}`;
      break;
    case "custom":
      base = settings.filenameTemplate.trim() || SAMPLE_TITLE;
      break;
    case "title":
    default:
      base = `${num}${SAMPLE_TITLE}`;
      break;
  }

  const name = settings.windowsSafeName
    ? sanitizeWindowsFilename(base, settings.maxFilenameLen)
    : base;
  return `${name}.${ext}`;
}
