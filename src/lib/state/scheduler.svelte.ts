// App-on belüli időzített globális frissítés (12. szakasz). A beállítás percben
// adja az intervallumot (0 = ki); esedékességkor csendben frissít (nincs modál),
// és ha kérve van, az új elemeket le is tölti. Futó letöltés alatt kimarad a kör
// — nem indítunk egymásra műveleteket.

import { orderedLibraries } from "../core/library/library-ops";
import { config } from "./config.svelte";
import { downloads } from "./downloads.svelte";
import { media } from "./media.svelte";
import { log } from "./log.svelte";

class SchedulerStore {
  #timer: ReturnType<typeof setInterval> | null = null;
  #minutes = 0;

  /** Az időzítő szinkronizálása a beállításhoz (be-/átállítás/kikapcsolás). */
  sync(minutes: number): void {
    if (minutes === this.#minutes) return;
    this.#minutes = minutes;
    if (this.#timer) clearInterval(this.#timer);
    this.#timer = null;
    if (minutes > 0) {
      this.#timer = setInterval(() => void this.#tick(), minutes * 60_000);
      log.add("app", "info", `Időzített frissítés bekapcsolva: ${minutes} percenként.`);
    }
  }

  async #tick(): Promise<void> {
    if (downloads.downloading) return; // futó letöltés alatt nem frissítünk rá
    await runScheduledRefresh("időzítő");
  }
}

/** Ütemezett/időzített frissítés egy menete (az időzítő és a Task Scheduler-indítás is ezt hívja). */
export async function runScheduledRefresh(source: string): Promise<void> {
  const libs = orderedLibraries(config.config);
  if (libs.length === 0) return;
  log.add("app", "info", `Ütemezett frissítés indul (${source}) — ${libs.length} könyvtár.`);
  if (config.config.global.autoRefreshDownload) {
    await downloads.refreshAndDownload(libs);
  } else {
    await media.refreshMany(libs);
  }
}

export const scheduler = new SchedulerStore();
