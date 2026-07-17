// Globális alkalmazásbeállítások és a toolchain/frissítés konfigurációja.

export type Theme = "light" | "dark" | "system";

export type GlobalSettings = {
  defaultTargetFolder: string;
  defaultProfileId: string;
  theme: Theme;
  /** Egyszerre aktív médiatételek globális felső korlátja (párhuzamos letöltés). */
  concurrentDownloads: number;
  /** Könyvtáranként egyszerre aktív tételek korlátja; 0 = nincs külön korlát (a globális dönt). */
  maxPerLibraryDownloads: number;
  /** Sikertelen letöltés automatikus újrapróbálásainak száma; 0 = nincs auto-retry. */
  autoRetryFailed: number;
  fragmentThreads: number;
  /** Windows-értesítések (sor befejeződött, tálcára rejtés). */
  notifications: boolean;
  /** Vágólap-figyelés: másolt URL-nél nem tolakodó hozzáadás-ajánló. */
  watchClipboard: boolean;
  /** App-on belüli időzített globális frissítés percenként; 0 = kikapcsolva. */
  autoRefreshMinutes: number;
  /** Időzített/ütemezett frissítésnél az új elemek automatikus letöltése is. */
  autoRefreshDownload: boolean;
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
