// Egységes hibamodell: a technikai hibákat felhasználóbarát, magyar hibákra képezzük.
// A naplóba mehet technikai részlet, de cookie/token/érzékeny parancssor SOHA.

export type AppErrorCode =
  | "ytdlp-not-found"
  | "ffmpeg-not-found"
  | "python-not-found"
  | "python-misconfigured"
  | "unsupported-url"
  | "video-unavailable"
  | "private-playlist"
  | "login-required"
  | "age-restricted"
  | "network-error"
  | "no-write-permission"
  | "disk-full"
  | "invalid-filename-template"
  | "invalid-config"
  | "process-crashed"
  | "update-check-failed"
  | "unknown";

export type AppError = {
  code: AppErrorCode;
  title: string;
  message: string;
  technicalDetails?: string;
  recoverable: boolean;
  suggestedAction?: string;
};

type CatalogEntry = {
  title: string;
  message: string;
  recoverable: boolean;
  suggestedAction?: string;
};

/** Magyar, emberi nyelvű leírások kódonként. A `text/hu.ts` ezt nem duplikálja. */
export const APP_ERROR_CATALOG: Record<AppErrorCode, CatalogEntry> = {
  "ytdlp-not-found": {
    title: "A yt-dlp nem található",
    message: "A letöltéshez szükséges yt-dlp eszköz nem érhető el.",
    recoverable: true,
    suggestedAction: "Ellenőrizd a környezeti állapotot, vagy add meg a yt-dlp elérési útját.",
  },
  "ffmpeg-not-found": {
    title: "Az FFmpeg nem található",
    message: "A hang/kép egyesítéséhez és konvertálásához FFmpeg szükséges.",
    recoverable: true,
    suggestedAction: "Telepítsd az FFmpeg-et, vagy add meg az elérési útját a beállításokban.",
  },
  "python-not-found": {
    title: "A Python nem található",
    message: "A yt-dlp Python-modulként való futtatásához Python szükséges.",
    recoverable: true,
    suggestedAction: "Telepítsd a Pythont, vagy használd a yt-dlp önálló változatát.",
  },
  "python-misconfigured": {
    title: "Hibás Python-konfiguráció",
    message: "A Python elérhető, de a yt-dlp modul nem futtatható vele.",
    recoverable: true,
    suggestedAction: "Ellenőrizd a Python-telepítést és a yt-dlp modul meglétét.",
  },
  "unsupported-url": {
    title: "Nem támogatott URL",
    message: "A megadott cím nem ismerhető fel támogatott forrásként.",
    recoverable: true,
    suggestedAction: "Ellenőrizd az URL helyességét.",
  },
  "video-unavailable": {
    title: "A videó nem érhető el",
    message: "A tartalom eltávolításra került, vagy nem elérhető ebből a régióból.",
    recoverable: false,
    suggestedAction: "Hagyd ki ezt az elemet, vagy nyisd meg a YouTube-oldalt.",
  },
  "private-playlist": {
    title: "Privát playlist",
    message: "A playlist privát, a tartalma bejelentkezés nélkül nem érhető el.",
    recoverable: false,
    suggestedAction: "Állíts be cookie-forrást, vagy használj nyilvános playlistet.",
  },
  "login-required": {
    title: "Bejelentkezés szükséges",
    message: "A tartalom megtekintéséhez bejelentkezés szükséges.",
    recoverable: true,
    suggestedAction: "Nyisd meg a cookie-beállításokat, majd próbáld újra.",
  },
  "age-restricted": {
    title: "Korhatáros tartalom",
    message: "A videó korhatáros, ezért bejelentkezés nélkül nem tölthető le.",
    recoverable: true,
    suggestedAction: "Állíts be bejelentkezett böngésző-cookie-t.",
  },
  "network-error": {
    title: "Hálózati hiba",
    message: "A művelet hálózati hiba miatt megszakadt.",
    recoverable: true,
    suggestedAction: "Ellenőrizd az internetkapcsolatot, majd próbáld újra.",
  },
  "no-write-permission": {
    title: "Nincs írási jogosultság",
    message: "A célmappába nem sikerült írni.",
    recoverable: true,
    suggestedAction: "Válassz másik célmappát, vagy ellenőrizd a jogosultságokat.",
  },
  "disk-full": {
    title: "Elfogyott a lemezterület",
    message: "Nincs elég szabad hely a letöltés befejezéséhez.",
    recoverable: true,
    suggestedAction: "Szabadíts fel helyet, vagy válassz másik meghajtót.",
  },
  "invalid-filename-template": {
    title: "Hibás fájlnévsablon",
    message: "A megadott fájlnévsablon érvénytelen.",
    recoverable: true,
    suggestedAction: "Javítsd a sablont a könyvtár beállításaiban.",
  },
  "invalid-config": {
    title: "Hibás konfiguráció",
    message: "A konfigurációs fájl nem értelmezhető.",
    recoverable: true,
    suggestedAction: "Az utolsó érvényes állapot maradt aktív; javítsd a hibás sort.",
  },
  "process-crashed": {
    title: "A folyamat váratlanul leállt",
    message: "A letöltési folyamat nem várt módon befejeződött.",
    recoverable: true,
    suggestedAction: "Próbáld újra a letöltést.",
  },
  "update-check-failed": {
    title: "A frissítés-ellenőrzés sikertelen",
    message: "Nem sikerült ellenőrizni az elérhető frissítéseket.",
    recoverable: true,
    suggestedAction: "Később próbáld újra; a helyi működés ettől még elérhető.",
  },
  unknown: {
    title: "Ismeretlen hiba",
    message: "Váratlan hiba történt.",
    recoverable: true,
    suggestedAction: "Nézd meg a naplót a részletekért.",
  },
};

/** Katalógus-alapú AppError előállítása, opcionális technikai részlettel. */
export function createAppError(code: AppErrorCode, technicalDetails?: string): AppError {
  const entry = APP_ERROR_CATALOG[code];
  return {
    code,
    title: entry.title,
    message: entry.message,
    recoverable: entry.recoverable,
    suggestedAction: entry.suggestedAction,
    technicalDetails,
  };
}

/** Bármely elkapott érték normalizálása AppError-ré (Rust-hiba, Error, string, ismeretlen). */
export function toAppError(value: unknown): AppError {
  // A Rust-oldal AppError-kompatibilis objektumot ad vissza — ismerjük fel.
  if (isAppError(value)) return value;
  const details = errorText(value);
  return createAppError("unknown", details);
}

function isAppError(value: unknown): value is AppError {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.code === "string" &&
    typeof v.title === "string" &&
    typeof v.message === "string" &&
    typeof v.recoverable === "boolean"
  );
}

function errorText(value: unknown): string | undefined {
  if (value instanceof Error) return value.message;
  if (typeof value === "string") return value;
  if (value === null || value === undefined) return undefined;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}
