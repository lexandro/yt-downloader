// A TAURI-HATÁR: kizárólag ez a modul importálhat @tauri-apps/* csomagot.
// Minden más kód tiszta .ts/.svelte marad — így a logika Node alatt tesztelhető,
// és egyetlen helyen auditálható, mi éri el a natív oldalt. Új natív képességet
// ide vezess be, típusos wrapper-függvényként.
import { getVersion } from "@tauri-apps/api/app";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ask, message, open, save } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeTextFile, watch } from "@tauri-apps/plugin-fs";
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from "@tauri-apps/plugin-notification";
import { readText } from "@tauri-apps/plugin-clipboard-manager";
import { check as checkUpdate, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import type { StorageInfo } from "./core/domain/storage";
import type { EnvironmentReport } from "./core/environment/types";
import type { ToolchainSettings } from "./core/domain/settings";
import type { PlaylistEntry } from "./core/playlist/diff";

/** Egy exportált backup ZIP tartalmi manifestje (validáláshoz, kicsomagolás előtt). */
export type BackupManifest = {
  hasConfig: boolean;
  configText: string | null;
  entries: string[];
};

// — Ablakvezérlők (frameless ablak, saját címsor) —

export function minimizeWindow(): Promise<void> {
  return getCurrentWindow().minimize();
}

export function toggleMaximizeWindow(): Promise<void> {
  return getCurrentWindow().toggleMaximize();
}

export function closeWindow(): Promise<void> {
  return getCurrentWindow().close();
}

/** A főablak elrejtése (tálcára) — a tray-ikon menüjéből hozható vissza. */
export function hideWindow(): Promise<void> {
  return getCurrentWindow().hide();
}

/**
 * Az ablak-bezárási kérés elfogása (X gomb, Alt+F4, tálca-bezárás). Ha a cb
 * igazat ad vissza, a bezárás megakad (pl. aktív letöltésnél tálcára rejtés).
 */
export function onCloseRequested(cb: () => boolean): Promise<() => void> {
  return getCurrentWindow().onCloseRequested((event) => {
    if (cb()) event.preventDefault();
  });
}

/** A tálcamenü „Globális frissítés" eseménye. A visszatérő fv. leiratkozik. */
export function onTrayRefresh(cb: () => void): Promise<() => void> {
  return listen("tray-refresh", () => cb());
}

/** A vágólap szöveges tartalma (vágólap-figyeléshez); üres string, ha nem szöveg. */
export function readClipboardText(): Promise<string> {
  return readText().catch(() => "");
}

/** Windows-értesítés; szükség esetén engedélyt kér. Hibája csendes (nem kritikus). */
export async function notify(title: string, body: string): Promise<void> {
  try {
    let granted = await isPermissionGranted();
    if (!granted) granted = (await requestPermission()) === "granted";
    if (granted) sendNotification({ title, body });
  } catch {
    // az értesítés kényelmi funkció — a hibája nem érinti a fő működést
  }
}

// — Tárolás / adatkönyvtár —

/** Az aktuális tárolási mód és a feloldott adatkönyvtár lekérése (Rust path API). */
export function getStorageInfo(): Promise<StorageInfo> {
  return invoke<StorageInfo>("get_storage_info");
}

/** Az adatkönyvtár megnyitása a Windows Fájlkezelőben. */
export function openDataDir(): Promise<void> {
  return invoke<void>("open_data_dir");
}

/** Tetszőleges mappa/fájl megnyitása a rendszer kezelőjével (pl. célmappa Explorerben). */
export function openPath(path: string): Promise<void> {
  return invoke<void>("open_path", { path });
}

/** Külső URL megnyitása az alapértelmezett böngészőben (csak http/https). */
export function openExternalUrl(url: string): Promise<void> {
  return invoke<void>("open_external_url", { url });
}

// — Konfiguráció és forráslisták (nyers szöveg; a szemantika a core/config-é) —

/** A config.toml nyers tartalma, vagy null, ha még nem létezik (friss telepítés). */
export function readConfig(): Promise<string | null> {
  return invoke<string | null>("read_config");
}

/** A config.toml atomi mentése (Rust: temp → verify → .bak → rename). */
export function writeConfig(text: string): Promise<void> {
  return invoke<void>("write_config", { text });
}

/** Egy URL-listás könyvtár forrásfájlja (sources/<id>.txt), vagy null, ha nincs. */
export function readSourceList(id: string): Promise<string | null> {
  return invoke<string | null>("read_source_list", { id });
}

/** Egy URL-listás könyvtár forrásfájljának atomi mentése. */
export function writeSourceList(id: string, text: string): Promise<void> {
  return invoke<void>("write_source_list", { id, text });
}

/** Egy könyvtár médialista-cache-e (állapot + metaadat perzisztálás), vagy null. */
export function readLibraryCache(id: string): Promise<string | null> {
  return invoke<string | null>("read_cache", { id });
}

export function writeLibraryCache(id: string, text: string): Promise<void> {
  return invoke<void>("write_cache", { id, text });
}

/** Létezik-e a fájl a lemezen (hiányzó-fájl felismeréshez). */
export function pathExists(path: string): Promise<boolean> {
  return invoke<boolean>("path_exists", { path });
}

// — Letöltési előzmények (runtime/history.jsonl) —

/** A teljes előzményfájl nyers tartalma (JSONL), vagy null, ha még nincs. */
export function readHistory(): Promise<string | null> {
  return invoke<string | null>("read_history");
}

/** Egy előzmény-bejegyzés (egy JSON-sor) hozzáfűzése. */
export function appendHistory(line: string): Promise<void> {
  return invoke<void>("append_history", { line });
}

/** Az előzmények törlése. */
export function clearHistory(): Promise<void> {
  return invoke<void>("clear_history");
}

/** Debounce-olt fájlfigyelés egy útvonalra (rekurzív). A visszatérő fv. leállítja. */
export function watchPath(
  path: string,
  onChange: () => void,
  delayMs = 400,
): Promise<() => void> {
  return watch(path, () => onChange(), { delayMs, recursive: true });
}

// — Export / import —

/** A beállítások exportálása ZIP-be (config.toml + sources + archives). */
export function exportBackup(dest: string): Promise<void> {
  return invoke<void>("export_backup", { dest });
}

/** Egy support-csomag fájlja: lapos név + már kitakart szöveges tartalom. */
export type BundleFile = { name: string; content: string };

/** Support-csomag (ZIP) írása a frontend által összeállított szövegfájlokból. */
export function exportSupportBundle(dest: string, files: BundleFile[]): Promise<void> {
  return invoke<void>("export_support_bundle", { dest, files });
}

/** Az alkalmazás verziója (tauri.conf.json a forrás). */
export function appVersion(): Promise<string> {
  return getVersion();
}

/** Egy backup ZIP manifestje (a config.toml validálásához, kicsomagolás nélkül). */
export function readBackupManifest(src: string): Promise<BackupManifest> {
  return invoke<BackupManifest>("read_backup_manifest", { src });
}

/** A backup importálása (előbb menti az aktuális állapotot, majd kicsomagol). */
export function importBackup(src: string): Promise<void> {
  return invoke<void>("import_backup", { src });
}

// — Managed tools (verziózott telepítés a data/tools alá) —

export type ManagedStatus = { kind: string; versions: string[]; current: string | null };

export type ManagedProgress = {
  tool: string;
  /** "resolve" | "download" | "verify" | "probe" | "activate" | "done" */
  phase: string;
  pct: number | null;
};

/** A telepített managed verziók és az aktív verzió eszközönként (offline). */
export function managedStatus(): Promise<ManagedStatus[]> {
  return invoke<ManagedStatus[]>("managed_status");
}

/** A legfrissebb elérhető verzió (hálózati hívás). */
export function managedLatest(kind: string): Promise<string> {
  return invoke<string>("managed_latest", { kind });
}

/** A legfrissebb verzió letöltése, ellenőrzése és aktiválása; a verziót adja vissza. */
export function managedInstall(kind: string): Promise<string> {
  return invoke<string>("managed_install", { kind });
}

/** Egy már telepített verzió aktiválása (rollback = korábbi aktiválása). */
export function managedActivate(kind: string, version: string): Promise<void> {
  return invoke<void>("managed_activate", { kind, version });
}

/** Egy nem aktív telepített verzió eltávolítása. */
export function managedRemove(kind: string, version: string): Promise<void> {
  return invoke<void>("managed_remove", { kind, version });
}

/** Feliratkozás a managed-telepítés progress-eseményeire. A visszatérő fv. leiratkozik. */
export function onManagedProgress(cb: (e: ManagedProgress) => void): Promise<() => void> {
  return listen<ManagedProgress>("managed-progress", (e) => cb(e.payload));
}

// — Alkalmazásfrissítés (aláírt Tauri updater) —

export type UpdateInfo = { version: string; notes: string };

export type UpdateProgress = { downloaded: number; total: number | null };

// A letöltésre kész frissítés natív fogantyúja — csak ezen a határon él.
let pendingUpdate: Update | null = null;

/** Frissítés keresése az aláírt endpointon; null, ha nincs újabb verzió. */
export async function checkForUpdate(): Promise<UpdateInfo | null> {
  const update = await checkUpdate();
  pendingUpdate = update;
  if (!update) return null;
  return { version: update.version, notes: update.body ?? "" };
}

/** A megtalált frissítés letöltése + telepítése, majd az app újraindítása. */
export async function installPendingUpdate(
  onProgress: (p: UpdateProgress) => void,
): Promise<void> {
  if (!pendingUpdate) throw new Error("Nincs letöltésre kész frissítés.");
  let downloaded = 0;
  let total: number | null = null;
  await pendingUpdate.downloadAndInstall((event) => {
    if (event.event === "Started") {
      total = event.data.contentLength ?? null;
    } else if (event.event === "Progress") {
      downloaded += event.data.chunkLength;
      onProgress({ downloaded, total });
    }
  });
  await relaunch();
}

// — Ütemezett frissítés (Windows Task Scheduler) —

/** Létezik-e a napi ütemezett frissítés feladata. */
export function scheduledTaskExists(): Promise<boolean> {
  return invoke<boolean>("scheduled_task_exists");
}

/** Napi ütemezett frissítés létrehozása/átállítása (HH:MM). */
export function scheduledTaskSet(time: string): Promise<void> {
  return invoke<void>("scheduled_task_set", { time });
}

/** Az ütemezett feladat törlése. */
export function scheduledTaskRemove(): Promise<void> {
  return invoke<void>("scheduled_task_remove");
}

/** Az app indítási argumentumai (--scheduled-refresh felismeréséhez). */
export function launchArgs(): Promise<string[]> {
  return invoke<string[]>("launch_args");
}

/** Ütemezett indítás futó app mellett (a single-instance továbbítja eseményként). */
export function onScheduledRefresh(cb: () => void): Promise<() => void> {
  return listen("scheduled-refresh", () => cb());
}

// — Környezetellenőrzés és folyamatkezelés —

/** A letöltési környezet felderítése (toolok, verziók, jogosultságok). */
export function checkEnvironment(toolchain: ToolchainSettings): Promise<EnvironmentReport> {
  return invoke<EnvironmentReport>("check_environment", { toolchain });
}

/** Tesztfolyamat indítása (streamel + megszakítható); visszaadja a folyamat azonosítóját. */
export function runSelfTest(): Promise<number> {
  return invoke<number>("run_self_test");
}

/** Egy futó folyamat megszakítása azonosító alapján. */
export function cancelProcess(id: number): Promise<void> {
  return invoke<void>("cancel_process", { id });
}

// — yt-dlp letöltés és metadata —

export type MetaItem = {
  url: string;
  id: string;
  title: string;
  durationSeconds: number | null;
  uploader: string | null;
  error: string | null;
};

/** Egy tétel letöltésének indítása a felépített argumentumokkal; visszaadja a folyamat id-t. */
export function runYtdlp(toolchain: ToolchainSettings, args: string[]): Promise<number> {
  return invoke<number>("run_ytdlp", { toolchain, args });
}

/** Könnyített metadata-lekérés több URL-re (nincs médialetöltés). */
export function fetchMetadata(toolchain: ToolchainSettings, urls: string[]): Promise<MetaItem[]> {
  return invoke<MetaItem[]>("fetch_metadata", { toolchain, urls });
}

/** Könnyített playlist-lekérés (flat): a bejegyzések azonosítója/címe, média nélkül. */
export function fetchPlaylist(toolchain: ToolchainSettings, url: string): Promise<PlaylistEntry[]> {
  return invoke<PlaylistEntry[]>("fetch_playlist", { toolchain, url });
}

/** Egy könyvtár yt-dlp download-archive fájljának útja (a mappát létrehozza). */
export function libraryArchivePath(id: string): Promise<string> {
  return invoke<string>("library_archive_path", { id });
}

export type ProcessOutput = { id: number; stream: string; line: string };
export type ProcessExit = { id: number; code: number | null; success: boolean };

/** Feliratkozás a folyamatok soronkénti kimenetére. A visszatérő fv. leiratkozik. */
export function onProcessOutput(cb: (e: ProcessOutput) => void): Promise<() => void> {
  return listen<ProcessOutput>("process-output", (e) => cb(e.payload));
}

/** Feliratkozás a folyamatok kilépésére (kód + siker). A visszatérő fv. leiratkozik. */
export function onProcessExit(cb: (e: ProcessExit) => void): Promise<() => void> {
  return listen<ProcessExit>("process-exit", (e) => cb(e.payload));
}

// — Fájl-dialógusok / szövegfájlok —

export async function pickFile(
  filters?: { name: string; extensions: string[] }[],
): Promise<string | null> {
  const result = await open({ multiple: false, filters });
  return typeof result === "string" ? result : null;
}

export async function pickSavePath(defaultPath?: string): Promise<string | null> {
  return save({ defaultPath });
}

/** Célmappa-választó (könyvtár). */
export async function pickFolder(defaultPath?: string): Promise<string | null> {
  const result = await open({ directory: true, multiple: false, defaultPath });
  return typeof result === "string" ? result : null;
}

/** Natív megerősítő párbeszéd (pl. törlés előtt). Igaz = megerősítve. */
export function confirmDialog(msg: string, title: string): Promise<boolean> {
  return ask(msg, { title, kind: "warning" });
}

/** Natív üzenet-párbeszéd (pl. importhiba jelzése). */
export async function messageDialog(msg: string, title: string): Promise<void> {
  await message(msg, { title, kind: "error" });
}

export function readFile(path: string): Promise<string> {
  return readTextFile(path);
}

export function writeFile(path: string, content: string): Promise<void> {
  return writeTextFile(path, content);
}
