// A konfiguráció állapota és perzisztálása. A szemantika a core/config-é; ez a
// store a betöltést (ipc → parse → migrate → normalize), a mentést (serialize →
// atomi ipc-írás) és a CRUD-műveleteket köti össze. Hibás config esetén az utolsó
// érvényes állapot marad, a hibaüzenet a UI-nak elérhető.

import type { AppConfig } from "../core/config/types";
import type { LibraryConfig } from "../core/domain/library";
import { parseConfig } from "../core/config/parse";
import { serializeConfig } from "../core/config/serialize";
import { emptyConfig } from "../core/config/defaults";
import { classifyReload } from "../core/config/reload";
import * as ops from "../core/library/library-ops";
import * as profileOps from "../core/profile/profile-ops";
import { parseProfileImport, serializeProfileExport } from "../core/profile/transfer";
import type { ProfileSettings } from "../core/domain/profile";
import type { DeleteProfileResult } from "../core/profile/profile-ops";
import {
  readConfig,
  writeConfig,
  writeSourceList,
  watchPath,
  exportBackup as ipcExportBackup,
  readBackupManifest as ipcReadManifest,
  importBackup as ipcImportBackup,
} from "../ipc";

function randomSuffix(): string {
  return Math.random().toString(36).slice(2, 6);
}

export type ImportResult = { ok: true } | { ok: false; error: string };

class ConfigStore {
  config = $state<AppConfig>(emptyConfig());
  loaded = $state(false);
  /** Parse-hiba üzenete, ha a config.toml sérült (az utolsó érvényes állapot marad). */
  parseError = $state<string | null>(null);
  /** Igaz egy ideig, ha külső módosítás miatt töltöttük újra a configot. */
  externallyReloaded = $state(false);

  // Amiről tudjuk, hogy legutóbb lemezre került (mentés vagy betöltés). A saját
  // írásunk visszhangjának eldobásához (nincs reload-loop).
  #knownText: string | null = null;
  #unwatch: (() => void) | null = null;
  #clearTimer: ReturnType<typeof setTimeout> | null = null;

  async init(): Promise<void> {
    try {
      const text = await readConfig();
      if (text === null) {
        // Friss telepítés: üres, de érvényes config — mentsük is le.
        this.config = emptyConfig();
        await this.persist();
      } else {
        this.apply(text);
      }
    } catch {
      // Nem-Tauri környezet (pl. böngésző-preview): marad az alapértelmezett.
    } finally {
      this.loaded = true;
    }
  }

  /** Nyers config-szöveg alkalmazása (induláskor és külső változáskor is ez fut). */
  apply(text: string): void {
    const result = parseConfig(text);
    if (result.ok) {
      this.config = result.config;
      this.parseError = null;
      this.#knownText = text;
      // migráció esetén a normalizált alakot vissza is írjuk
      if (result.migrated) void this.persist();
    } else {
      // Hibás config: az utolsó érvényes állapotot tartjuk, csak jelezzük.
      this.parseError = result.error;
    }
  }

  private async persist(): Promise<void> {
    const text = serializeConfig(this.config);
    this.#knownText = text; // előre beállítjuk, hogy a watcher a saját írást eldobja
    try {
      await writeConfig(text);
    } catch {
      // A mentési hiba a naplóba kerül majd (3. szakasz); a UI-t nem töri meg.
    }
  }

  /** Fájlfigyelés indítása az adatkönyvtárra: külső config-módosítás újratöltése. */
  async startWatching(dataDir: string): Promise<void> {
    try {
      this.#unwatch = await watchPath(dataDir, () => void this.#onExternalChange());
    } catch {
      // Nem-Tauri környezet vagy a figyelés nem elérhető.
    }
  }

  stopWatching(): void {
    this.#unwatch?.();
    this.#unwatch = null;
  }

  async #onExternalChange(): Promise<void> {
    try {
      const text = await readConfig();
      if (text === null) return;
      if (classifyReload(text, this.#knownText) === "apply-external") {
        this.apply(text);
        this.#flagExternal();
      }
    } catch {
      // olvasási hiba (pl. félkész mentés) — a következő eseménynél újra próbáljuk
    }
  }

  #flagExternal(): void {
    this.externallyReloaded = true;
    if (this.#clearTimer) clearTimeout(this.#clearTimer);
    this.#clearTimer = setTimeout(() => (this.externallyReloaded = false), 5000);
  }

  /** Export a megadott ZIP-útvonalra. */
  async exportTo(dest: string): Promise<void> {
    await ipcExportBackup(dest);
  }

  /** Import: előbb validálja a csomag konfigurációját, csak utána cseréli le. */
  async importFrom(src: string): Promise<ImportResult> {
    const manifest = await ipcReadManifest(src);
    if (!manifest.hasConfig || manifest.configText === null) {
      return { ok: false, error: "A csomag nem tartalmaz konfigurációt." };
    }
    const parsed = parseConfig(manifest.configText);
    if (!parsed.ok) {
      return { ok: false, error: `A csomag konfigurációja érvénytelen: ${parsed.error}` };
    }
    await ipcImportBackup(src); // menti az aktuális állapotot, majd kicsomagol
    const text = await readConfig();
    if (text !== null) this.apply(text);
    return { ok: true };
  }

  async createLibrary(input: ops.NewLibraryInput): Promise<LibraryConfig> {
    const { config, library } = ops.createLibrary(this.config, input, randomSuffix());
    this.config = config;
    // URL-listás könyvtárhoz üres forrásfájl, hogy a fájlkötés meglegyen.
    if (library.sourceType === "url-list") {
      try {
        await writeSourceList(library.id, "");
      } catch {
        // nem-Tauri környezet
      }
    }
    await this.persist();
    return library;
  }

  async copyLibrary(id: string): Promise<void> {
    this.config = ops.copyLibrary(this.config, id, randomSuffix());
    await this.persist();
  }

  async deleteLibrary(id: string): Promise<void> {
    this.config = ops.deleteLibrary(this.config, id);
    await this.persist();
  }

  async moveLibrary(id: string, delta: number): Promise<void> {
    this.config = ops.moveLibrary(this.config, id, delta);
    await this.persist();
  }

  async updateLibrary(
    id: string,
    patch: Partial<Omit<LibraryConfig, "id">>,
  ): Promise<void> {
    this.config = ops.updateLibrary(this.config, id, patch);
    await this.persist();
  }

  /** Globális beállítások módosítása és mentése. */
  async updateGlobal(patch: Partial<AppConfig["global"]>): Promise<void> {
    this.config = { ...this.config, global: { ...this.config.global, ...patch } };
    await this.persist();
  }

  async createProfile(name: string): Promise<string> {
    const { config, profile } = profileOps.createProfile(this.config, name, randomSuffix());
    this.config = config;
    await this.persist();
    return profile.id;
  }

  async duplicateProfile(id: string): Promise<string | null> {
    const res = profileOps.duplicateProfile(this.config, id, randomSuffix());
    if (!res) return null;
    this.config = res.config;
    await this.persist();
    return res.profile.id;
  }

  /** Profil név + beállítások mentése EGY íróművelettel (nem két külön persist). */
  async saveProfile(id: string, name: string, settings: ProfileSettings): Promise<void> {
    let cfg = profileOps.renameProfile(this.config, id, name);
    cfg = profileOps.updateProfileSettings(cfg, id, settings);
    this.config = cfg;
    await this.persist();
  }

  /** Törlés — a védett/használatban lévő eseteket az eredmény jelzi (nincs csendes bukás). */
  async deleteProfile(id: string): Promise<DeleteProfileResult> {
    const res = profileOps.deleteProfile(this.config, id);
    if (res.ok) {
      this.config = res.config;
      await this.persist();
    }
    return res;
  }

  async setDefaultProfile(id: string): Promise<void> {
    this.config = profileOps.setDefaultProfile(this.config, id);
    await this.persist();
  }

  /** Egy profil exportált JSON-szövege, vagy null, ha a profil nem létezik. */
  exportProfileText(id: string): string | null {
    const profile = this.config.profiles.find((p) => p.id === id);
    return profile ? serializeProfileExport(profile) : null;
  }

  /** Profil importálása JSON-szövegből; sikernél az új profil id-ját adja. */
  async importProfileFromText(
    text: string,
  ): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
    const parsed = parseProfileImport(text);
    if (!parsed.ok) return parsed;
    const { config, profile } = profileOps.importProfile(
      this.config,
      parsed.name,
      parsed.settings,
      randomSuffix(),
    );
    this.config = config;
    await this.persist();
    return { ok: true, id: profile.id };
  }
}

export const config = new ConfigStore();
