// Tárolási állapot: a Rust `get_storage_info` command eredménye. Az egyetlen
// natív hívás az ipc.ts-en át történik; hibát nem dobunk tovább, csak jelzünk.

import type { StorageInfo } from "../core/domain/storage";
import { getStorageInfo, openDataDir } from "../ipc";

class StorageState {
  info = $state<StorageInfo | null>(null);
  failed = $state(false);

  async init(): Promise<void> {
    try {
      this.info = await getStorageInfo();
      this.failed = false;
    } catch {
      // Nem-Tauri környezet (pl. böngésző-preview) vagy feloldási hiba.
      this.info = null;
      this.failed = true;
    }
  }

  async openDir(): Promise<void> {
    try {
      await openDataDir();
    } catch {
      // A hiba a naplóba kerül majd; a UI-t nem töri meg.
    }
  }
}

export const storage = new StorageState();
