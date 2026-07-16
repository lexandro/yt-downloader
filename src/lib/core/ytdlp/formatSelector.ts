// yt-dlp formátumválasztó argumentumok a profil-beállításokból. Tiszta függvény:
// bemenet a beállítás, kimenet argumentumlista (SOHA nem shell string).

import type { ProfileSettings, AudioQuality, VideoQuality } from "../domain/profile";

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

function audioArgs(settings: ProfileSettings): string[] {
  const args = ["-f", "bestaudio/best", "-x"];
  if (settings.audioFormat !== "original") {
    args.push("--audio-format", settings.audioFormat);
  }
  args.push("--audio-quality", AUDIO_QUALITY[settings.audioQuality]);
  return args;
}

function videoArgs(settings: ProfileSettings): string[] {
  const q = settings.videoQuality;
  const cap = HEIGHT_CAP[q];
  if (cap !== undefined) {
    return ["-f", `bv*[height<=${cap}]+ba/b[height<=${cap}]`];
  }
  if (q === "mp4-compat") {
    return [
      "-f",
      "bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/bv*+ba/b",
      "--merge-output-format",
      "mp4",
    ];
  }
  if (q === "small") {
    return ["-f", "wv*+wa/w"];
  }
  // "best"
  return ["-f", "bv*+ba/b"];
}

export function formatArgs(settings: ProfileSettings): string[] {
  return settings.contentType === "audio" ? audioArgs(settings) : videoArgs(settings);
}
