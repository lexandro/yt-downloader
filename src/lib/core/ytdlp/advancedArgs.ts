// A haladó (7. szakasz) profil-beállítások yt-dlp argumentumai. Tiszta függvény:
// bemenet a beállítás, kimenet argumentumlista (SOHA nem shell string). Minden mező
// no-op alapon: üres/`none`/`off`/0 esetén nem kerül be argumentum.

import type { ProfileSettings } from "../domain/profile";

// yt-dlp `--limit-rate` érték: szám + opcionális K/M/G utótag (pl. `2M`, `500K`).
const RATE_LIMIT_RE = /^\d+(\.\d+)?[KMGkmg]?$/;

function cookieArgs(s: ProfileSettings): string[] {
  if (s.cookieSource === "browser" && s.cookieBrowser.trim()) {
    return ["--cookies-from-browser", s.cookieBrowser.trim()];
  }
  if (s.cookieSource === "file" && s.cookieFile.trim()) {
    return ["--cookies", s.cookieFile.trim()];
  }
  return [];
}

function subtitleArgs(s: ProfileSettings): string[] {
  if (!s.writeSubtitles) return [];
  const args = ["--write-subs", "--write-auto-subs"];
  const langs = s.subtitleLangs.trim();
  if (langs) args.push("--sub-langs", langs);
  if (s.embedSubtitles) args.push("--embed-subs");
  return args;
}

export function advancedArgs(s: ProfileSettings): string[] {
  const args: string[] = [...cookieArgs(s)];

  if (s.proxy.trim()) args.push("--proxy", s.proxy.trim());
  const rate = s.rateLimit.trim();
  if (RATE_LIMIT_RE.test(rate)) args.push("--limit-rate", rate);

  if (s.retries > 0) {
    const r = String(s.retries);
    args.push("--retries", r, "--fragment-retries", r);
  }

  if (s.sponsorBlock === "mark") args.push("--sponsorblock-mark", "all");
  else if (s.sponsorBlock === "remove") args.push("--sponsorblock-remove", "default");

  args.push(...subtitleArgs(s));

  // Egyedi FFmpeg utófeldolgozó-argumentumok. A yt-dlp EGY stringet vár `ffmpeg:` prefixszel,
  // amit belül maga bont fel; nálunk ez egyetlen argv-elem — sosem shell string.
  const ff = s.ffmpegArgs.trim();
  if (ff) args.push("--postprocessor-args", `ffmpeg:${ff}`);

  return args;
}
