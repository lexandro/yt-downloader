// Managed tools állapota: telepített/aktív verziók, legfrissebb elérhető verzió,
// telepítési folyamat követése. Sikeres telepítés/átváltás után a környezet-
// ellenőrzés újrafut, hogy a felderítés (managed forrás) azonnal látszódjon.

import { toAppError } from "../core/errors/app-error";
import {
  managedStatus,
  managedLatest,
  managedInstall,
  managedActivate,
  managedRemove,
  onManagedProgress,
  type ManagedStatus,
  type ManagedProgress,
} from "../ipc";
import { environment } from "./environment.svelte";
import { log } from "./log.svelte";

class ManagedStore {
  status = $state<ManagedStatus[]>([]);
  /** Eszköz → legutóbb lekért legfrissebb verzió. */
  latest = $state<Record<string, string>>({});
  /** Eszköz → folyamatban lévő művelet progressze. */
  progress = $state<Record<string, ManagedProgress>>({});
  /** Eszköz → fut-e rajta művelet (telepítés/aktiválás/eltávolítás). */
  busy = $state<Record<string, boolean>>({});
  #ready = false;

  async initEvents(): Promise<void> {
    if (this.#ready) return;
    this.#ready = true;
    try {
      await onManagedProgress((e) => {
        this.progress = { ...this.progress, [e.tool]: e };
      });
    } catch {
      // nem-Tauri környezet
    }
  }

  async load(): Promise<void> {
    try {
      this.status = await managedStatus();
    } catch (e) {
      log.add("app", "error", `Managed eszközök lekérése sikertelen: ${toAppError(e).message}`);
    }
  }

  async checkLatest(kind: string): Promise<void> {
    try {
      const version = await managedLatest(kind);
      this.latest = { ...this.latest, [kind]: version };
    } catch (e) {
      log.add("app", "error", `Verzió-lekérés sikertelen (${kind}): ${toAppError(e).message}`);
    }
  }

  async install(kind: string): Promise<void> {
    if (this.busy[kind]) return;
    this.busy = { ...this.busy, [kind]: true };
    try {
      const version = await managedInstall(kind);
      log.add("app", "info", `Managed telepítés kész: ${kind} ${version}`);
      await this.#refresh();
    } catch (e) {
      log.add("app", "error", `Telepítési hiba (${kind}): ${toAppError(e).message}`);
    } finally {
      this.busy = { ...this.busy, [kind]: false };
      this.progress = { ...this.progress, [kind]: { tool: kind, phase: "done", pct: null } };
    }
  }

  /** Egy telepített verzió aktiválása (rollback = korábbi verzió aktiválása). */
  async activate(kind: string, version: string): Promise<void> {
    try {
      await managedActivate(kind, version);
      log.add("app", "info", `Aktív verzió átváltva: ${kind} → ${version}`);
      await this.#refresh();
    } catch (e) {
      log.add("app", "error", `Átváltási hiba (${kind}): ${toAppError(e).message}`);
    }
  }

  async remove(kind: string, version: string): Promise<void> {
    try {
      await managedRemove(kind, version);
      log.add("app", "info", `Eltávolítva: ${kind} ${version}`);
      await this.load();
    } catch (e) {
      log.add("app", "error", `Eltávolítási hiba (${kind}): ${toAppError(e).message}`);
    }
  }

  /** Állapot-frissítés + a környezetellenőrzés újrafuttatása (felderítés-frissítés). */
  async #refresh(): Promise<void> {
    await this.load();
    void environment.check();
  }
}

export const managed = new ManagedStore();
