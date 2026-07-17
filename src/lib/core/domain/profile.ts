// Letöltési profil és annak beállításai. A profil a több könyvtár által megosztott
// letöltési konfiguráció; a könyvtár ezt `overrides`-szal írhatja felül.
// Az emberi nyelvű nevekhez lásd `core/text/hu.ts`.

export type ContentType = "audio" | "video";

export type AudioFormat = "mp3" | "m4a" | "opus" | "original";

/** Hang minőségi preset (a nyers bitráta a haladó módban jön). */
export type AudioQuality = "best" | "high" | "good" | "economy";

/** Videó minőségi/kompatibilitási preset. */
export type VideoQuality =
  | "best"
  | "2160"
  | "1440"
  | "1080"
  | "720"
  | "480"
  | "mp4-compat"
  | "small";

/** Fájlnévképzési stílus. `custom` esetén a `filenameTemplate` a mérvadó. */
export type FilenameStyle =
  | "title"
  | "index-title"
  | "artist-title"
  | "playlist-title"
  | "custom";

/** A számozás számjegyeinek darabszáma (három- vagy négyjegyű). */
export type NumberingWidth = 3 | 4;

/** Videó kodekpreferencia (lágy, `--format-sort` alapú — nem kemény szűrő). */
export type VideoCodec = "any" | "h264" | "h265" | "av1" | "vp9";

/** Videó konténer az egyesítéshez. `auto` = a preset dönt (nincs kényszerítés). */
export type VideoContainer = "auto" | "mp4" | "mkv" | "webm";

/** Cookie-forrás a hitelesített letöltésekhez. `none` = nincs cookie. */
export type CookieSource = "none" | "browser" | "file";

/** SponsorBlock viselkedés: kikapcsolva, csak jelölés (fejezet), vagy kivágás. */
export type SponsorBlockMode = "off" | "mark" | "remove";

/** Egy profil (vagy könyvtár-override) effektív letöltési beállításai. */
export type ProfileSettings = {
  contentType: ContentType;
  audioFormat: AudioFormat;
  audioQuality: AudioQuality;
  videoQuality: VideoQuality;
  filenameStyle: FilenameStyle;
  filenameTemplate: string;
  numbering: boolean;
  numberingStart: number;
  numberingWidth: NumberingWidth;
  windowsSafeName: boolean;
  maxFilenameLen: number;
  album: string;
  usePlaylistAsAlbum: boolean;
  embedMetadata: boolean;
  embedThumbnail: boolean;
  thumbnailAsJpg: boolean;
  splitChapters: boolean;
  skipExisting: boolean;
  subfolderTemplate: string;

  // --- Haladó beállítások (7. szakasz). Alapból no-op: üres/`none`/`off`/0 → nincs extra argumentum. ---
  /** Cookie-forrás típusa; a konkrét böngésző/fájl a lenti mezőkben. */
  cookieSource: CookieSource;
  /** `browser` forrásnál a böngésző neve (pl. `chrome`, `firefox`, `edge`). */
  cookieBrowser: string;
  /** `file` forrásnál a Netscape-cookie fájl elérési útja. */
  cookieFile: string;
  /** HTTP/HTTPS/SOCKS proxy URL (üres = nincs). */
  proxy: string;
  /** Sebességkorlát yt-dlp formában (pl. `2M`, `500K`); üres/érvénytelen = korlátlan. */
  rateLimit: string;
  /** Újrapróbálkozások száma hiba esetén (letöltés és fragment egyaránt). */
  retries: number;
  /** SponsorBlock viselkedés. */
  sponsorBlock: SponsorBlockMode;
  /** Feliratok letöltése (kézi + automatikus). */
  writeSubtitles: boolean;
  /** Felirat-nyelvek yt-dlp `--sub-langs` formában (pl. `hu,en`). */
  subtitleLangs: string;
  /** Feliratok beágyazása a médiafájlba (ha `writeSubtitles`). */
  embedSubtitles: boolean;
  /** Egyedi, nyers yt-dlp argumentumok. TOKENIZÁLT tömb — SOHA nem shell string. */
  extraArgs: string[];

  // --- Formátum-csoport (7/2. rész). Alapból no-op: üres/`any`/`auto` → a preset dönt. ---
  /** Pontos yt-dlp `-f` formátumkifejezés; ha nem üres, felülírja a preset formátumot. */
  formatSelector: string;
  /** Videó kodekpreferencia (lágy sorbarendezés). */
  videoCodec: VideoCodec;
  /** Videó egyesítési konténer. */
  container: VideoContainer;
  /** Egyedi hang-bitráta (pl. `192K`); ha érvényes, felülírja a minőségi presetet. */
  customAudioBitrate: string;
  /** Egyedi FFmpeg utófeldolgozó-argumentumok EGY stringként (`--postprocessor-args ffmpeg:`). */
  ffmpegArgs: string;
};

export type Profile = {
  id: string;
  name: string;
  builtin: boolean;
  settings: ProfileSettings;
};

/** Egy könyvtár által felülírt profil-beállítások (részleges). */
export type ProfileOverrides = Partial<ProfileSettings>;
