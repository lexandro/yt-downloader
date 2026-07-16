// Globális alkalmazásbeállítások és a toolchain/frissítés konfigurációja.

export type Theme = "light" | "dark" | "system";

export type GlobalSettings = {
  defaultTargetFolder: string;
  defaultProfileId: string;
  theme: Theme;
  /** MVP-ben 1 aktív médiatétel; a fragment-szálak külön yt-dlp beállítás. */
  concurrentDownloads: number;
  fragmentThreads: number;
};

/** Eszköz-elérési utak; üres = automatikus feloldás (explicit → tools/ → PATH → python -m). */
export type ToolchainSettings = {
  pythonPath: string;
  ytDlpPath: string;
  ffmpegPath: string;
  ffprobePath: string;
};

export type UpdateSettings = {
  checkOnStartup: boolean;
  channel: string;
};
