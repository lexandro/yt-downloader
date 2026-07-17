// Alkalmazásfrissítés állapota (11. szakasz). Telepített módban a beépített,
// aláírt updater tölt és telepít (MSI + újraindítás); portable módban nincs
// csendes csere — a felhasználó a release-oldalról tölti le az új verziót.

import { toAppError } from "../core/errors/app-error";
import {
  checkForUpdate,
  installPendingUpdate,
  openExternalUrl,
  type UpdateInfo,
  type UpdateProgress,
} from "../ipc";
import { log } from "./log.svelte";
import { storage } from "./storage.svelte";

export const RELEASES_URL = "https://github.com/lexandro/yt-downloader/releases/latest";

class UpdateStore {
  available = $state<UpdateInfo | null>(null);
  checking = $state(false);
  installing = $state(false);
  progress = $state<UpdateProgress | null>(null);
  /** A banner elrejtve marad, ha a felhasználó elhalasztotta ezt a verziót. */
  dismissed = $state(false);

  /** Portable módban nincs helyben-telepítés — letöltési oldalt ajánlunk. */
  get portable(): boolean {
    return storage.info?.mode === "portable";
  }

  async check(manual = false): Promise<void> {
    if (this.checking) return;
    this.checking = true;
    try {
      this.available = await checkForUpdate();
      this.dismissed = false;
      if (this.available) {
        log.add("app", "info", `Új verzió érhető el: ${this.available.version}`);
      } else if (manual) {
        log.add("app", "info", "Nincs újabb verzió — az alkalmazás naprakész.");
      }
    } catch (e) {
      // Induláskori ellenőrzésnél a hálózati hiba csendes; kézi keresésnél látszik.
      if (manual) {
        log.add("app", "error", `Frissítés-ellenőrzés sikertelen: ${toAppError(e).message}`);
      }
    } finally {
      this.checking = false;
    }
  }

  async install(): Promise<void> {
    if (!this.available || this.installing) return;
    if (this.portable) {
      await openExternalUrl(RELEASES_URL).catch(() => {});
      return;
    }
    this.installing = true;
    this.progress = null;
    try {
      // Sikernél az app újraindul — ide vissza sem térünk.
      await installPendingUpdate((p) => (this.progress = p));
    } catch (e) {
      log.add("app", "error", `A frissítés telepítése sikertelen: ${toAppError(e).message}`);
      this.installing = false;
      this.progress = null;
    }
  }

  dismiss(): void {
    this.dismissed = true;
  }
}

export const update = new UpdateStore();
