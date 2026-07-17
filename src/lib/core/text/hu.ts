// Centralizált magyar UI-szövegréteg. A komponensek innen olvassák a feliratokat,
// hogy a szövegek ne legyenek szétszórva hardcode-olva és később lokalizálhatók legyenek.

import type { DownloadState } from "../domain/media";
import type { LibraryStatus } from "../domain/library";

export const hu = {
  appName: "yt-dlp Könyvtárkezelő",

  menu: {
    file: "Fájl",
    library: "Könyvtár",
    download: "Letöltés",
    view: "Nézet",
    tools: "Eszközök",
    help: "Súgó",
  },

  toolbar: {
    refreshAndDownload: "Frissítés és új elemek letöltése",
    newLibrary: "Új könyvtár",
    addUrl: "URL hozzáadása",
    findNew: "Új elemek keresése",
    startDownload: "Letöltés indítása",
    pause: "Szüneteltetés",
    resume: "Folytatás",
    stop: "Leállítás",
    open: "Megnyitás",
    settings: "Beállítások",
  },

  scope: {
    current: "Aktuális",
    selected: "Kijelölt",
    all: "Összes",
  },

  sidebar: {
    searchPlaceholder: "Könyvtár keresése…",
    filterAll: "Mind",
    filterNew: "Új",
    filterRunning: "Folyamatban",
    filterError: "Hiba",
    groupPinned: "Rögzítve",
    groupLibraries: "Könyvtárak",
    navAllDownloads: "Összes letöltés",
    navHistory: "Előzmények",
    navErrors: "Hibák",
    navProfiles: "Profilok",
    navLog: "Napló",
  },

  libraryHeader: {
    refresh: "Frissítés",
    downloadNew: "Új elemek letöltése",
    downloadMissing: "Összes hiányzó letöltése",
    openInExplorer: "Megnyitás a Fájlkezelőben",
    settings: "Beállítások",
    sourceUrlList: "URL-lista",
    sourcePlaylist: "YouTube-playlist",
    profile: "Profil",
    target: "Célmappa",
    lastCheck: "Frissítve",
    newItems: "Új elem",
  },

  statusBar: {
    envOk: "yt-dlp környezet: Rendben",
    envChecking: "Környezet ellenőrzése…",
    activeDownloads: "Aktív letöltések",
    queued: "Várakozik",
    speed: "Sebesség",
    freeSpace: "Szabad hely",
    lastRefresh: "Utolsó frissítés",
  },

  storage: {
    portable: "Hordozható mód",
    installed: "Telepített mód",
    openDataDir: "Adatkönyvtár megnyitása",
    notWritable: "Az adatkönyvtár nem írható",
  },

  env: {
    title: "Környezeti állapot",
    recheck: "Újraellenőrzés",
    checking: "A letöltési környezet ellenőrzése folyamatban…",
    checkingShort: "Környezet ellenőrzése…",
    downloadBlocked: "A letöltés a környezet ellenőrzéséig / a hiányzó eszközök pótlásáig tiltott.",
    groupRequired: "Kötelező komponensek",
    groupOptional: "Nem kötelező komponensek",
    groupPermissions: "Jogosultságok és mappák",
    found: "Rendben",
    missing: "Hiányzik",
    optionalMissing: "Opcionális — nincs telepítve",
    dataDirWritable: "Adatkönyvtár írható",
    dataDirNotWritable: "Az adatkönyvtár nem írható",
    pythonModule: "Python-modulként",
    selfTest: "Tesztfolyamat futtatása",
    cancel: "Megszakítás",
    version: "Verzió",
    path: "Elérési út",
    source: "Forrás",
    saveDiagnostics: "Diagnosztika mentése",
    saveSupportBundle: "Support-csomag mentése",
  },

  tools: {
    title: "Eszközkezelő",
    subtitle: "Verziózott managed eszközök — telepítés, frissítés, visszaváltás",
    open: "Eszközkezelő",
    notInstalled: "Nincs managed telepítés",
    active: "Aktív",
    checkLatest: "Frissítés keresése",
    latestKnown: "Legfrissebb",
    install: "Telepítés",
    update: "Frissítés erre:",
    upToDate: "Naprakész",
    activate: "Aktiválás",
    removeVersion: "Törlés",
    removeTitle: "Verzió törlése",
    removeConfirm: "Biztosan törlöd ezt a telepített verziót? A művelet nem vonható vissza.",
    installedVersions: "Telepített verziók",
    note: "A managed eszközök a data/tools alá kerülnek, a rendszer telepítéseit nem módosítják. A korábbi verziók visszaváltáshoz megmaradnak.",
  },

  history: {
    title: "Előzmények",
    refresh: "Frissítés",
    clear: "Törlés",
    clearTitle: "Előzmények törlése",
    clearConfirm: "Biztosan törlöd a teljes letöltési előzményt? A művelet nem vonható vissza.",
    searchPlaceholder: "Keresés cím, könyvtár vagy URL szerint…",
    filterAll: "Mind",
    empty: "Még nincs előzmény — a befejezett, sikertelen és megszakított letöltések ide kerülnek.",
    colTime: "Időpont",
    colOutcome: "Eredmény",
    colTitle: "Cím",
    colLibrary: "Könyvtár",
    colFormat: "Formátum",
    colSize: "Méret",
    openFile: "Fájl megnyitása",
    entries: "bejegyzés",
  },
} as const;

const TOOL_NAMES: Record<string, string> = {
  "yt-dlp": "yt-dlp",
  ffmpeg: "FFmpeg",
  ffprobe: "FFprobe",
  python: "Python",
  node: "Node.js",
  deno: "Deno",
};

export function toolDisplayName(kind: string): string {
  return TOOL_NAMES[kind] ?? kind;
}

const LIBRARY_STATUS_LABELS: Record<LibraryStatus, string> = {
  "up-to-date": "Naprakész",
  "new-items": "Új elem",
  running: "Folyamatban",
  error: "Hiba",
  "check-needed": "Ellenőrzés szükséges",
};

export function libraryStatusLabel(status: LibraryStatus): string {
  return LIBRARY_STATUS_LABELS[status];
}

const DOWNLOAD_STATE_LABELS: Record<DownloadState, string> = {
  pending: "Nincs letöltve",
  resolving: "Információ lekérése",
  queued: "Várólistán",
  downloading: "Letöltés",
  postProcessing: "Hang és kép egyesítése",
  writingMetadata: "Metaadatok írása",
  completed: "Elkészült",
  skipped: "Kihagyva (megvan)",
  failed: "Hiba",
  cancelled: "Megszakítva",
  missing: "Hiányzik a fájl",
};

export function downloadStateLabel(state: DownloadState): string {
  return DOWNLOAD_STATE_LABELS[state];
}
