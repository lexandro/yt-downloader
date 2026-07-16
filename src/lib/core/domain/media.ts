// Médiatétel — egy letölthető/letöltött elem egy könyvtáron belül, valamint a
// letöltési folyamat állapotgépe.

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
  | "cancelled";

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
  /** Tervezett vagy tényleges fájlnév. */
  filename?: string;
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
};
