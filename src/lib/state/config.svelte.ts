// A konfiguráció állapota és perzisztálása. A szemantika a core/config-é; ez a
// store a betöltést (ipc → parse → migrate → normalize), a mentést (serialize →
// atomi ipc-írás) és a CRUD-műveleteket köti össze. Hibás config esetén az utolsó
// érvényes állapot marad, a hibaüzenet a UI-nak elérhető.

import type { AppConfig } from "../core/config/types";
import type { LibraryConfig } from "../core/domain/library";
import { parseConfig } from "../core/config/parse";
import { serializeConfig } from "../core/config/serialize";
import { emptyConfig } from "../core/config/defaults";
import * as ops from "../core/library/library-ops";
import { readConfig, writeConfig, writeSourceList } from "../ipc";

function randomSuffix(): string {
  return Math.random().toString(36).slice(2, 6);
}

class ConfigStore {
  config = $state<AppConfig>(emptyConfig());
  loaded = $state(false);
  /** Parse-hiba üzenete, ha a config.toml sérült (az utolsó érvényes állapot marad). */
  parseError = $state<string | null>(null);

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
      // migráció esetén a normalizált alakot vissza is írjuk
      if (result.migrated) void this.persist();
    } else {
      // Hibás config: az utolsó érvényes állapotot tartjuk, csak jelezzük.
      this.parseError = result.error;
    }
  }

  private async persist(): Promise<void> {
    try {
      await writeConfig(serializeConfig(this.config));
    } catch {
      // A mentési hiba a naplóba kerül majd (3. szakasz); a UI-t nem töri meg.
    }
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
}

export const config = new ConfigStore();
