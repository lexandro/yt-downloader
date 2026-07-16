// A letöltési környezet állapota. Induláskor aszinkron ellenőrzés (nem blokkoló);
// a letöltésindítás az ellenőrzés végéig és a kötelező toolok meglétéig tiltott.

import type { EnvironmentReport, EnvPhase } from "../core/environment/types";
import { canStartDownloads } from "../core/environment/reducer";
import { checkEnvironment } from "../ipc";
import { config } from "./config.svelte";

class EnvironmentStore {
  phase = $state<EnvPhase>("idle");
  report = $state<EnvironmentReport | null>(null);

  async check(): Promise<void> {
    this.phase = "checking";
    try {
      this.report = await checkEnvironment(config.config.toolchain);
      this.phase = "done";
    } catch {
      // Nem-Tauri környezet vagy váratlan hiba — a helyi működést nem blokkoljuk.
      this.phase = "failed";
      this.report = null;
    }
  }

  /** Letöltésindítás engedélyezett-e (ellenőrzés kész + kötelező toolok + írható mappa). */
  get canDownload(): boolean {
    return canStartDownloads({ phase: this.phase, report: this.report });
  }
}

export const environment = new EnvironmentStore();
