// Profil-beállítások normalizálása. A teljes és a részleges (override) alak is
// innen jön, hogy az enum-készletek egy helyen legyenek.

import type {
  Profile,
  ProfileSettings,
  ProfileOverrides,
  ContentType,
  AudioFormat,
  AudioQuality,
  VideoQuality,
  FilenameStyle,
  NumberingWidth,
} from "../domain/profile";
import { DEFAULT_PROFILE_SETTINGS } from "./defaults";
import { asRecord, bool, int, oneOf, str } from "./coerce";

const CONTENT_TYPES: ContentType[] = ["audio", "video"];
const AUDIO_FORMATS: AudioFormat[] = ["mp3", "m4a", "opus", "original"];
const AUDIO_QUALITIES: AudioQuality[] = ["best", "high", "good", "economy"];
const VIDEO_QUALITIES: VideoQuality[] = [
  "best",
  "2160",
  "1440",
  "1080",
  "720",
  "480",
  "mp4-compat",
  "small",
];
const FILENAME_STYLES: FilenameStyle[] = [
  "title",
  "index-title",
  "artist-title",
  "playlist-title",
  "custom",
];

// A settings kulcsai → az adott kulcs kényszerítője a defaultból kiindulva.
type Key = keyof ProfileSettings;

function coerceKey(key: Key, raw: unknown, base: ProfileSettings): ProfileSettings[Key] {
  switch (key) {
    case "contentType":
      return oneOf(raw, CONTENT_TYPES, base.contentType);
    case "audioFormat":
      return oneOf(raw, AUDIO_FORMATS, base.audioFormat);
    case "audioQuality":
      return oneOf(raw, AUDIO_QUALITIES, base.audioQuality);
    case "videoQuality":
      return oneOf(raw, VIDEO_QUALITIES, base.videoQuality);
    case "filenameStyle":
      return oneOf(raw, FILENAME_STYLES, base.filenameStyle);
    case "numberingWidth":
      return (int(raw, base.numberingWidth) === 4 ? 4 : 3) as NumberingWidth;
    case "numberingStart":
      return int(raw, base.numberingStart, 0);
    case "maxFilenameLen":
      return int(raw, base.maxFilenameLen, 1);
    case "filenameTemplate":
    case "album":
    case "subfolderTemplate":
      return str(raw, base[key]);
    default:
      // a maradék mind boolean
      return bool(raw, base[key] as boolean);
  }
}

const SETTINGS_KEYS = Object.keys(DEFAULT_PROFILE_SETTINGS) as Key[];

/** Teljes profil-beállítások: a defaultból indulva, minden kulcsot kényszerítve. */
export function normalizeSettings(raw: unknown, base = DEFAULT_PROFILE_SETTINGS): ProfileSettings {
  const rec = asRecord(raw);
  const out = { ...base } as ProfileSettings;
  for (const key of SETTINGS_KEYS) {
    if (key in rec) {
      (out[key] as ProfileSettings[Key]) = coerceKey(key, rec[key], base);
    }
  }
  return out;
}

/** Részleges (override) beállítások: CSAK a jelen lévő kulcsokat tartalmazza. */
export function normalizeOverrides(raw: unknown): ProfileOverrides {
  const rec = asRecord(raw);
  const out: ProfileOverrides = {};
  for (const key of SETTINGS_KEYS) {
    if (key in rec) {
      (out[key] as ProfileSettings[Key]) = coerceKey(key, rec[key], DEFAULT_PROFILE_SETTINGS);
    }
  }
  return out;
}

export function normalizeProfile(raw: unknown): Profile | null {
  const rec = asRecord(raw);
  const id = str(rec.id, "");
  if (id === "") return null; // id nélküli profil értelmezhetetlen
  return {
    id,
    name: str(rec.name, id),
    builtin: bool(rec.builtin, false),
    settings: normalizeSettings(rec.settings),
  };
}
