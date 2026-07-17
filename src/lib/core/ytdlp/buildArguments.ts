// A yt-dlp argumentumlista tiszta összeállítása egy letöltendő tételhez. SOHA nem
// állít elő shell stringet; az executable-t (közvetlen exe vagy python -m yt_dlp)
// a Rust oldal oldja fel. A gépi feldolgozású progress-sablon a parseProgress-hez illik.

import type { ProfileSettings } from "../domain/profile";
import type { SourceType } from "../domain/library";
import { formatArgs } from "./formatSelector";
import { nameTemplate } from "./outputTemplate";
import { advancedArgs } from "./advancedArgs";
import { WINDOWS_RESERVED_CHARS } from "../naming/filename";

export type BuildArgsInput = {
  settings: ProfileSettings;
  sourceType: SourceType;
  targetFolder: string;
  /** A tétel sorszáma (autonumber-start), hogy külön processzeknél is jó legyen a számozás. */
  index: number;
  url: string;
  /** Kényszerített újraletöltés: a meglévő fájlt is felülírja (nem hagyja ki). */
  force?: boolean;
};

/** A parseProgress ezt a prefixet keresi a soronkénti progress-kimenetben. */
export const PROGRESS_TEMPLATE =
  "download:[dlprog] %(progress._percent_str)s|%(progress._speed_str)s|%(progress._eta_str)s";

function joinPath(folder: string, rest: string): string {
  const trimmed = folder.replace(/[\\/]+$/, "");
  return `${trimmed}\\${rest}`;
}

// A fájlnévbe kerülő metaadat-mezők, amelyeken a tiltott karaktereket cseréljük. A beépített
// névstílusok a title/artist/uploader mezőket használják; a channel/album/playlist a gyakori
// egyedi sablonokhoz. (Egyedi sablon ezen kívüli mezőt is használhat — arra a yt-dlp
// lookalike-ja marad; lásd doc/configuration-format.md.)
const FILENAME_METADATA_FIELDS =
  "title,artist,uploader,creator,channel,track,album,playlist_title";
// Windowson tiltott karakterek Python-regex karakterosztálya (yt-dlp --replace-in-metadata),
// a core/naming egyetlen forrás-készletéből származtatva (a `\`-t escape-elve).
const WINDOWS_RESERVED_RE = `[${WINDOWS_RESERVED_CHARS.replace(/\\/g, "\\\\")}]`;

export function buildArguments(input: BuildArgsInput): string[] {
  const { settings, sourceType, targetFolder, index, url, force } = input;
  const args: string[] = [];

  // formátum / minőség
  args.push(...formatArgs(settings));

  // kimeneti út-sablon
  const name = nameTemplate(settings, sourceType);
  const sub = settings.subfolderTemplate.trim();
  args.push("-o", joinPath(targetFolder, sub ? `${sub}\\${name}` : name));
  if (settings.numbering) {
    args.push("--autonumber-start", String(index));
  }

  // Kihagyás FÁJL-LÉTEZÉS alapján (nem archívum): ha a fájl megvan → kihagyja,
  // ha törölték → újratölti. A force a meglévőt is felülírja.
  if (force) {
    args.push("--force-overwrites");
  } else if (settings.skipExisting) {
    args.push("--no-overwrites");
  }

  // metaadatok és borító
  if (settings.embedMetadata) args.push("--embed-metadata");
  if (settings.embedThumbnail) args.push("--embed-thumbnail");
  if (settings.thumbnailAsJpg) args.push("--convert-thumbnails", "jpg");

  // album
  if (settings.usePlaylistAsAlbum) {
    args.push("--parse-metadata", "%(playlist_title)s:%(meta_album)s");
  } else if (settings.album.trim()) {
    args.push("--parse-metadata", `%(album|${settings.album.trim()})s:%(meta_album)s`);
  }

  // fejezetek külön fájlba
  if (settings.splitChapters) args.push("--split-chapters");

  // Windows-kompatibilis fájlnevek + hossz-limit
  if (settings.windowsSafeName) {
    // A yt-dlp a tiltott karaktereket alapból zavaró lookalike-okra cseréli (｜ ： ⧸).
    // A metaadat-mezőkben MÉG a névsablon kiértékelése ELŐTT `_`-ra cseréljük őket, hogy
    // az eredmény egyezzen az UI-előnézettel (core/naming/sanitizeWindowsFilename).
    args.push("--replace-in-metadata", FILENAME_METADATA_FIELDS, WINDOWS_RESERVED_RE, "_");
    args.push("--windows-filenames");
  }
  args.push("--trim-filenames", String(settings.maxFilenameLen));

  // haladó opciók (cookie, proxy, sebességkorlát, retry, SponsorBlock, feliratok)
  args.push(...advancedArgs(settings));

  // gépi feldolgozású, soronkénti progress
  args.push("--newline", "--no-color", "--progress-template", PROGRESS_TEMPLATE);

  // egy tétel = egy videó (ne bontsa playlisté). A felhasználó egyedi argumentumai
  // EZ UTÁN jönnek, hogy szükség esetén felül tudják bírálni (yt-dlp: utolsó nyer).
  // Már tokenizált tömb — sosem shell string.
  args.push("--no-playlist");
  args.push(...settings.extraArgs);
  args.push(url);

  return args;
}
