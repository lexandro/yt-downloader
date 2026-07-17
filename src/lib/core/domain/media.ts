// Médiatétel — egy letölthető/letöltött elem egy könyvtáron belül, valamint a
// letöltési folyamat állapotgépe.

import type { AudioFormat, AudioQuality, ContentType, VideoQuality } from "./profile";

/**
 * Egyszeri formátum-felülírás egy tétel újraletöltéséhez ("újraletöltés más
 * formátumban"). Csak a preset-mezőket fedi; az alkalmazás szabályait a
 * core/ytdlp/formatOverride végzi.
 */
export type FormatOverride = {
  contentType: ContentType;
  audioFormat: AudioFormat;
  audioQuality: AudioQuality;
  videoQuality: VideoQuality;
};

/**
 * Letöltési folyamat állapotai. A sorrend a tipikus életciklust követi.
 * A 100%-os hálózati letöltés után az utófeldolgozási fázisok külön állapotok,
 * hogy a progress soha ne "ragadjon" 100%-on magyarázat nélkül.
 */
export type DownloadState =
  | "pending"
  | "resolving"
  | "queued"
  | "downloading"
  | "postProcessing"
  | "writingMetadata"
  | "completed"
  | "skipped"
  | "failed"
  | "cancelled"
  /** Korábban letöltött, de a fájl már nem található a lemezen. */
  | "missing";

export type MediaItem = {
  /** A sorrend a letöltési várólista sorrendje (URL-lista/playlist szerint). */
  order: number;
  title: string;
  url: string;
  /** Stabil YouTube-videoazonosító — a playlist-diff és az archive kulcsa. */
  videoId?: string;
  /** Emberi olvasható hossz (pl. "5:37"), ha ismert. */
  duration?: string;
  state: DownloadState;
  format?: string;
  quality?: string;
  /** Tényleges fájlnév (a yt-dlp kimenetéből). */
  filename?: string;
  /** A kész fájl teljes elérési útja (megnyitáshoz / hiányzó-fájl ellenőrzéshez). */
  outputPath?: string;
  /** Bájt vagy undefined, amíg ismeretlen. */
  sizeBytes?: number;
  /** 0–100 a hálózati letöltéshez; az utófeldolgozásnak külön állapota van. */
  progress?: number;
  /** Emberi olvasható sebesség (pl. "9,1 MB/s") vagy undefined. */
  speed?: string;
  /** Hátralévő idő szövegként (pl. "0:48") vagy undefined. */
  eta?: string;
  /** Hibaüzenet, ha az állapot "failed". */
  error?: string;
  /** Kényszerített újraletöltés jelölő (az archívumot kihagyja a következő letöltésnél). */
  force?: boolean;
  /** Egyszeri formátum-felülírás a következő letöltéshez; terminális állapotnál törlődik. */
  formatOverride?: FormatOverride;
  /** Prioritás a párhuzamos ütemezéshez: nagyobb = előbb indul. Alapértelmezés 0. */
  priority?: number;
  /** Eddigi (sikertelen) próbálkozások száma az auto-retry policy-hez. */
  attempts?: number;
};
