// Windows-kompatibilis fájlnévképzés. A tényleges nevet a yt-dlp `-o` sablon adja,
// de az UI-előnézethez és a validáláshoz ugyanezt a szűrést használjuk.

// Windowson tiltott karakterek fájlnévben — NYERS készlet, egyetlen forrás. Ezt használja
// a preview-szűrés (lentebb) és a yt-dlp `--replace-in-metadata` regex is (buildArguments),
// hogy a letöltött fájlnév biztosan egyezzen az előnézettel.
export const WINDOWS_RESERVED_CHARS = '<>:"/\\|?*';
// Regex-karakterosztály a nyers készletből (a `\`-t escape-elve).
const INVALID = new RegExp(`[${WINDOWS_RESERVED_CHARS.replace(/\\/g, "\\\\")}]`, "g");
// Vezérlőkarakterek (0x00–0x1F).
// eslint-disable-next-line no-control-regex
const CONTROL = new RegExp("[\x00-\x1f]", "g");
// Fenntartott eszköznevek (kiterjesztés nélkül vizsgálva).
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

/**
 * Fájlnév biztonságossá tétele Windowson: tiltott/vezérlő karakterek cseréje,
 * záró pont/szóköz levágása, fenntartott nevek elkerülése, hosszkorlát.
 */
export function sanitizeWindowsFilename(name: string, maxLen = 120): string {
  let out = name.replace(INVALID, "_").replace(CONTROL, "");
  // több egymás utáni whitespace egy szóközzé
  out = out.replace(/\s+/g, " ").trim();
  // záró pontok és szóközök tiltottak Windowson
  out = out.replace(/[. ]+$/g, "");
  if (RESERVED.test(out)) out = `_${out}`;
  if (out.length > maxLen) out = out.slice(0, maxLen).trimEnd();
  return out.length > 0 ? out : "cim_nelkul";
}

/** Sorszám nullákkal feltöltve a megadott szélességre (3 vagy 4 jegy). */
export function formatIndex(n: number, width: number): string {
  return String(Math.max(0, Math.trunc(n))).padStart(width, "0");
}
