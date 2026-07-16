// A TAURI-HATÁR: kizárólag ez a modul importálhat @tauri-apps/* csomagot.
// Minden más kód tiszta .ts/.svelte marad — így a logika Node alatt tesztelhető,
// és egyetlen helyen auditálható, mi éri el a natív oldalt. Új natív képességet
// ide vezess be, típusos wrapper-függvényként.
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ask, open, save } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import type { StorageInfo } from "./core/domain/storage";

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
export function confirmDialog(message: string, title: string): Promise<boolean> {
  return ask(message, { title, kind: "warning" });
}

export function readFile(path: string): Promise<string> {
  return readTextFile(path);
}

export function writeFile(path: string, content: string): Promise<void> {
  return writeTextFile(path, content);
}
