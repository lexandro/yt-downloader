// A formátum-/minőség-presetek közös felirat-listái a beállítás-űrlapokhoz
// (BasicSettingsFields, RedownloadFormatDialog). Az értékkészlet a domain
// enumokat tükrözi — új preset itt ÉS a domain/profile típusban jelenik meg.

import type { AudioFormat, AudioQuality, FilenameStyle, VideoQuality } from "$lib/core/domain/profile";

type Opt<T> = { v: T; l: string };

export const AUDIO_FORMATS: readonly Opt<AudioFormat>[] = [
  { v: "mp3", l: "MP3" },
  { v: "m4a", l: "M4A" },
  { v: "opus", l: "Opus" },
  { v: "original", l: "Eredeti hangformátum" },
];

export const AUDIO_QUALITY: readonly Opt<AudioQuality>[] = [
  { v: "best", l: "Legjobb" },
  { v: "high", l: "Kiváló" },
  { v: "good", l: "Jó" },
  { v: "economy", l: "Takarékos" },
];

export const VIDEO_QUALITY: readonly Opt<VideoQuality>[] = [
  { v: "best", l: "Legjobb" },
  { v: "2160", l: "Maximum 2160p" },
  { v: "1440", l: "Maximum 1440p" },
  { v: "1080", l: "Maximum 1080p" },
  { v: "720", l: "Maximum 720p" },
  { v: "480", l: "Maximum 480p" },
  { v: "mp4-compat", l: "Kompatibilis MP4" },
  { v: "small", l: "Kis fájlméret" },
];

export const FILENAME_STYLES: readonly Opt<FilenameStyle>[] = [
  { v: "title", l: "Csak cím" },
  { v: "index-title", l: "Sorszám és cím" },
  { v: "artist-title", l: "Előadó és cím" },
  { v: "playlist-title", l: "Playlist-sorszám és cím" },
  { v: "custom", l: "Egyedi sablon" },
];
