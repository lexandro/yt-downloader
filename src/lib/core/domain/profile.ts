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
};

export type Profile = {
  id: string;
  name: string;
  builtin: boolean;
  settings: ProfileSettings;
};

/** Egy könyvtár által felülírt profil-beállítások (részleges). */
export type ProfileOverrides = Partial<ProfileSettings>;
