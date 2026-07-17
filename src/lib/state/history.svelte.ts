// Letöltési előzmények nézet-állapota: a runtime/history.jsonl beolvasása
// (legutóbbi elöl), és a teljes előzmény törlése. Az írás nem itt történik —
// a downloads store rögzíti a terminális kimeneteket az ipc-n keresztül.

import { parseHistoryJsonl, type HistoryEntry } from "../core/history/history";
import { toAppError } from "../core/errors/app-error";
import { readHistory, clearHistory } from "../ipc";
import { log } from "./log.svelte";

class HistoryStore {
  entries = $state<HistoryEntry[]>([]);
  loading = $state(false);

  /** Újratöltés a lemezről; a fájl időrendjét megfordítjuk (legutóbbi elöl). */
  async load(): Promise<void> {
    this.loading = true;
    try {
      const text = await readHistory();
      this.entries = parseHistoryJsonl(text).reverse();
    } catch (e) {
      log.add("app", "error", `Az előzmények betöltése nem sikerült: ${toAppError(e).message}`);
    } finally {
      this.loading = false;
    }
  }

  /** A teljes előzmény törlése (a hívó erősíttet meg a felhasználóval). */
  async clear(): Promise<void> {
    try {
      await clearHistory();
      this.entries = [];
      log.add("app", "info", "Letöltési előzmények törölve.");
    } catch (e) {
      log.add("app", "error", `Az előzmények törlése nem sikerült: ${toAppError(e).message}`);
    }
  }
}

export const history = new HistoryStore();
