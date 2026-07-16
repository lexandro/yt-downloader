// A yt-dlp argumentumlista tiszta összeállítása egy letöltendő tételhez. SOHA nem
// állít elő shell stringet; az executable-t (közvetlen exe vagy python -m yt_dlp)
// a Rust oldal oldja fel. A gépi feldolgozású progress-sablon a parseProgress-hez illik.

import type { ProfileSettings } from "../domain/profile";
import type { SourceType } from "../domain/library";
import { formatArgs } from "./formatSelector";
import { nameTemplate } from "./outputTemplate";

export type BuildArgsInput = {
  settings: ProfileSettings;
  sourceType: SourceType;
  targetFolder: string;
  archivePath: string;
  /** A tétel sorszáma (autonumber-start), hogy külön processzeknél is jó legyen a számozás. */
  index: number;
  url: string;
  /** Kényszerített újraletöltés: az archívumot figyelmen kívül hagyja, felülír. */
  force?: boolean;
};

/** A parseProgress ezt a prefixet keresi a soronkénti progress-kimenetben. */
export const PROGRESS_TEMPLATE =
  "download:[dlprog] %(progress._percent_str)s|%(progress._speed_str)s|%(progress._eta_str)s";

function joinPath(folder: string, rest: string): string {
  const trimmed = folder.replace(/[\\/]+$/, "");
  return `${trimmed}\\${rest}`;
}

export function buildArguments(input: BuildArgsInput): string[] {
  const { settings, sourceType, targetFolder, archivePath, index, url, force } = input;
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

  // archívum és már letöltöttek kihagyása; force esetén az archívumot kihagyjuk és felülírunk
  if (force) {
    args.push("--force-overwrites");
  } else if (settings.skipExisting) {
    args.push("--download-archive", archivePath, "--no-overwrites");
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
  if (settings.windowsSafeName) args.push("--windows-filenames");
  args.push("--trim-filenames", String(settings.maxFilenameLen));

  // gépi feldolgozású, soronkénti progress
  args.push("--newline", "--no-color", "--progress-template", PROGRESS_TEMPLATE);

  // egy tétel = egy videó (ne bontsa playlisté)
  args.push("--no-playlist", url);

  return args;
}
