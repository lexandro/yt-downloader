// yt-dlp formátumválasztó argumentumok a profil-beállításokból. Tiszta függvény:
// bemenet a beállítás, kimenet argumentumlista (SOHA nem shell string).
//
// Öröklés a preset és a haladó (7/2) mezők közt: a `formatSelector` (pontos `-f`)
// felülírja a preset formátumot; a `container` felülírja a preset egyesítési konténerét;
// a `customAudioBitrate` felülírja a hangminőségi presetet. Üres/`any`/`auto` = a preset dönt.

import type {
  ProfileSettings,
  AudioQuality,
  VideoQuality,
  VideoCodec,
} from "../domain/profile";

// Hang minőségi preset → yt-dlp --audio-quality (0 = legjobb … 10 = legkisebb).
const AUDIO_QUALITY: Record<AudioQuality, string> = {
  best: "0",
  high: "2",
  good: "5",
  economy: "9",
};

// Videó felbontáskorlátos presetek → maximális magasság.
const HEIGHT_CAP: Partial<Record<VideoQuality, number>> = {
  "2160": 2160,
  "1440": 1440,
  "1080": 1080,
  "720": 720,
  "480": 480,
};

// Kodekpreferencia → yt-dlp --format-sort mező (lágy sorbarendezés, nem kemény szűrő).
const VCODEC_SORT: Record<Exclude<VideoCodec, "any">, string> = {
  h264: "vcodec:h264",
  h265: "vcodec:h265",
  av1: "vcodec:av01",
  vp9: "vcodec:vp9",
};

// Egyedi hang-bitráta elfogadott formája (pl. `192K`, `320`).
const BITRATE_RE = /^\d+k?$/i;

function audioArgs(s: ProfileSettings): string[] {
  const args = ["-f", s.formatSelector.trim() || "bestaudio/best", "-x"];
  if (s.audioFormat !== "original") {
    args.push("--audio-format", s.audioFormat);
  }
  const bitrate = s.customAudioBitrate.trim();
  const quality = BITRATE_RE.test(bitrate) ? bitrate : AUDIO_QUALITY[s.audioQuality];
  args.push("--audio-quality", quality);
  return args;
}

/** A preset (vagy a pontos felülírás) `-f` formátum-értéke videóhoz. */
function videoFormatValue(s: ProfileSettings): string {
  const exact = s.formatSelector.trim();
  if (exact) return exact;
  const cap = HEIGHT_CAP[s.videoQuality];
  if (cap !== undefined) return `bv*[height<=${cap}]+ba/b[height<=${cap}]`;
  if (s.videoQuality === "mp4-compat") return "bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/bv*+ba/b";
  if (s.videoQuality === "small") return "wv*+wa/w";
  return "bv*+ba/b";
}

/** Az egyesítési konténer: explicit felülírás, különben a preset alapértéke (vagy nincs). */
function videoMergeFormat(s: ProfileSettings): string | null {
  if (s.container !== "auto") return s.container;
  // A kompatibilis MP4 preset alapból mp4-be egyesít — csak ha nincs pontos felülírás.
  if (s.videoQuality === "mp4-compat" && !s.formatSelector.trim()) return "mp4";
  return null;
}

function videoArgs(s: ProfileSettings): string[] {
  const args = ["-f", videoFormatValue(s)];
  const merge = videoMergeFormat(s);
  if (merge) args.push("--merge-output-format", merge);
  if (s.videoCodec !== "any") args.push("-S", VCODEC_SORT[s.videoCodec]);
  return args;
}

export function formatArgs(settings: ProfileSettings): string[] {
  return settings.contentType === "audio" ? audioArgs(settings) : videoArgs(settings);
}
