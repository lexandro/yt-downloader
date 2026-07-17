// Letöltő-motor: várólista-vezérlés (indítás/szünet/leállítás), párhuzamos
// slotok, yt-dlp folyamat-események, előzmény-rögzítés és sor-vége értesítés.
// A médialistákat a media store birtokolja — a motor azon keresztül olvassa és
// írja a tétel-állapotokat; a tiszta döntések a core/queue és core/ytdlp alatt.

import type { MediaItem, FormatOverride } from "../core/domain/media";
import type { LibraryConfig } from "../core/domain/library";
import type { ProcessOutput, ProcessExit } from "../ipc";
import { effectiveSettings } from "../core/config/effective";
import { orderedLibraries } from "../core/library/library-ops";
import { buildArguments } from "../core/ytdlp/buildArguments";
import { parseProgressLine } from "../core/ytdlp/parseProgress";
import { applyFormatOverride } from "../core/ytdlp/formatOverride";
import { applyProgressEvent, enqueueAll, retryFailed, failurePatch } from "../core/queue/queue";
import { selectStartable, totalActive, activeCount } from "../core/queue/scheduler";
import { historyEntryFor, serializeHistoryEntry, type HistoryOutcome } from "../core/history/history";
import { toAppError } from "../core/errors/app-error";
import { config } from "./config.svelte";
import { media } from "./media.svelte";
import { log } from "./log.svelte";
import {
  runYtdlp,
  cancelProcess,
  onProcessOutput,
  onProcessExit,
  appendHistory,
  notify,
} from "../ipc";

class DownloadsStore {
  /** Szüneteltetve: nem indul új tétel, de a már futók befejeződnek (nem megszakítás). */
  paused = $state(false);

  // Aktív processzek: yt-dlp folyamat-id → melyik könyvtár melyik tétele. Nem $state:
  // csak belső event-routinghoz kell; a UI-reaktivitást a tétel-állapotok adják.
  #slots = new Map<number, { libId: string; order: number }>();
  // Elindított, de még nem slotolt (runYtdlp await alatti) tételek száma. A „minden kész /
  // minden leállt" döntésnél ez is számít, különben egy await-közbeni indítás kimaradna.
  #pendingStarts = 0;
  // Igaz, amíg megszakítás fut: nem indítunk új tételt, a kilépők „cancelled".
  #stopping = false;
  #ready = false;
  // A futó menet összesítői a sor-vége értesítéshez (Windows notification).
  #sessionDone = 0;
  #sessionFailed = 0;
  #hadActivity = false;

  /** Fut-e bármelyik letöltés (bármely könyvtárban). */
  get downloading(): boolean {
    return totalActive(media.byLib) > 0;
  }

  /** Összes aktív (slotot foglaló) tétel — a státuszsorhoz. */
  get activeTotal(): number {
    return totalActive(media.byLib);
  }

  /** Fut-e letöltés az adott könyvtárban (a fejléc jelöléséhez). */
  isDownloading(libId: string): boolean {
    return activeCount(media.itemsFor(libId)) > 0;
  }

  /** Egy reprezentatív aktív tétel (a státuszsor sebesség-kijelzőjéhez). */
  get active(): MediaItem | null {
    const running: MediaItem["state"][] = ["downloading", "resolving", "postProcessing", "writingMetadata"];
    for (const items of Object.values(media.byLib)) {
      const it = items.find((i) => running.includes(i.state));
      if (it) return it;
    }
    return null;
  }

  /** Van-e bárhol sikertelen tétel (a globális „újrapróbálás" engedélyezéséhez). */
  get hasFailed(): boolean {
    return Object.values(media.byLib).some((items) => items.some((i) => i.state === "failed"));
  }

  async initEvents(): Promise<void> {
    if (this.#ready) return;
    this.#ready = true;
    try {
      await onProcessOutput((e) => this.#onOutput(e));
      await onProcessExit((e) => this.#onExit(e));
      log.add("app", "info", "Folyamat-események figyelése aktív.");
    } catch (e) {
      log.add("app", "error", `Nem sikerült feliratkozni a folyamat-eseményekre: ${toAppError(e).message}`);
    }
  }

  start(library: LibraryConfig): void {
    media.byLib[library.id] = enqueueAll(media.itemsFor(library.id));
    const queued = media.itemsFor(library.id).filter((i) => i.state === "queued").length;
    log.add("app", "info", `Letöltés indítása kérve: ${library.name} — ${queued} tétel a sorban.`);
    this.#resume();
  }

  retry(library: LibraryConfig): void {
    media.byLib[library.id] = retryFailed(media.itemsFor(library.id));
    this.#resume();
  }

  /** Minden könyvtár sikertelen tételeinek újrapróbálása (globális művelet). */
  retryAllFailed(): void {
    for (const libId of Object.keys(media.byLib)) {
      media.byLib[libId] = retryFailed(media.itemsFor(libId));
    }
    this.#resume();
  }

  /** Az összes frissített könyvtár új elemeinek letöltése (az összesítőből). */
  downloadAllNew(): void {
    void this.refreshAndDownload(orderedLibraries(config.config));
  }

  /** Frissítés + az új elemek letöltése a megadott könyvtárakra (globális művelet). */
  async refreshAndDownload(libraries: LibraryConfig[]): Promise<void> {
    await media.refreshMany(libraries);
    for (const lib of libraries) media.byLib[lib.id] = enqueueAll(media.itemsFor(lib.id));
    this.#resume();
  }

  /**
   * Egy tétel kényszerített újraletöltése (archívum figyelmen kívül) — pl. törölt
   * fájl, vagy más formátumban kért újraletöltés (`formatOverride`).
   */
  forceRedownload(library: LibraryConfig, order: number, formatOverride?: FormatOverride): void {
    media.update(library.id, order, {
      state: "queued",
      force: true,
      formatOverride,
      error: undefined,
      progress: undefined,
    });
    this.#resume();
  }

  /** Egy tétel előrevétele: a könyvtár legmagasabb prioritása fölé emeli, majd feltölti a slotokat. */
  bumpToFront(libId: string, order: number): void {
    const maxP = media.itemsFor(libId).reduce((m, it) => Math.max(m, it.priority ?? 0), 0);
    media.update(libId, order, { priority: maxP + 1 });
    this.#fillSlots();
  }

  /** Hard-stop: nem indul új tétel, a futó processzeket azonnal leállítjuk. */
  async cancelActive(): Promise<void> {
    this.#stopping = true;
    this.paused = false;
    const ids = [...this.#slots.keys()];
    await Promise.all(ids.map((id) => cancelProcess(id).catch(() => {})));
    // Ha nem volt aktív processz (pl. szüneteltetett, üres sor), zárjuk le a leállást.
    if (this.#idle()) this.#stopping = false;
  }

  /** Várólista szüneteltetése: a futók befejeződnek, új nem indul. */
  pauseQueue(): void {
    this.paused = true;
    log.add("app", "info", "Letöltési sor szüneteltetve — a futók befejeződnek.");
  }

  /** Folytatás: a szabad slotok újratöltése a limitig. */
  resumeQueue(): void {
    this.paused = false;
    this.#fillSlots();
  }

  /** Az indítás-belépők közös lezárása: leállás/szünet feloldása + slot-feltöltés. */
  #resume(): void {
    this.#stopping = false;
    this.paused = false;
    this.#fillSlots();
  }

  /** A szabad slotok feltöltése a limitek és a prioritás szerint (core/queue/scheduler). */
  #fillSlots(): void {
    if (this.#stopping || this.paused) return;
    const g = config.config.global;
    const limit = Math.max(1, g.concurrentDownloads);
    // Könyvtáranként aktív korlát: 0 = nincs külön korlát (a globális limit dönt).
    const perLib = g.maxPerLibraryDownloads > 0 ? g.maxPerLibraryDownloads : limit;
    const libOrder = orderedLibraries(config.config).map((l) => l.id);
    const starts = selectStartable(media.byLib, limit, perLib, libOrder);
    for (const s of starts) void this.#startItem(s.libId, s.order);
  }

  async #startItem(libId: string, order: number): Promise<void> {
    const library = config.config.libraries.find((l) => l.id === libId);
    const item = media.itemsFor(libId).find((i) => i.order === order);
    if (!library || !item) return;
    // Slotfoglalás AZONNAL (resolving + pendingStarts), hogy a párhuzamos indítások ne
    // lépjék túl a limitet, és egy await-közbeni indítás se maradjon ki a leállításból.
    this.#pendingStarts++;
    this.#hadActivity = true;
    media.update(libId, order, { state: "resolving", progress: undefined, error: undefined });
    try {
      const base = effectiveSettings(config.config, library);
      // Egyszeri formátum-felülírás (újraletöltés más formátumban), ha a tételen van.
      const settings = item.formatOverride ? applyFormatOverride(base, item.formatOverride) : base;
      const args = buildArguments({
        settings,
        sourceType: library.sourceType,
        targetFolder: library.targetFolder,
        index: settings.numberingStart + (order - 1),
        url: item.url,
        force: item.force,
      });
      log.add("app", "info", `Letöltés indítása: ${item.title}${item.force ? " (újraletöltés)" : ""}`);
      const id = await runYtdlp(config.config.toolchain, args);
      this.#slots.set(id, { libId, order });
      this.#pendingStarts--;
      log.add("app", "debug", `yt-dlp folyamat elindult (id=${id}).`);
      // Verseny: ha közben megszakítás indult (az await alatt), azonnal állítsuk le ezt is.
      if (this.#stopping) void cancelProcess(id).catch(() => {});
    } catch (e) {
      this.#pendingStarts--;
      const err = toAppError(e);
      media.update(libId, order, { state: "failed", error: err.message, force: undefined, formatOverride: undefined });
      this.#record(libId, item, "failed", err.message);
      log.add("app", "error", `Nem sikerült elindítani: ${item.title} — ${err.technicalDetails ?? err.message}`);
      this.#onSlotSettled(); // a felszabadult kapacitással a következőt (vagy leállás zárása)
    }
  }

  #onOutput(e: ProcessOutput): void {
    const slot = this.#slots.get(e.id);
    if (!slot) return;
    const ev = parseProgressLine(e.line);
    if (!ev) return;
    const item = media.itemsFor(slot.libId).find((i) => i.order === slot.order);
    if (item) media.update(slot.libId, slot.order, applyProgressEvent(item, ev));
  }

  #onExit(e: ProcessExit): void {
    const slot = this.#slots.get(e.id);
    if (!slot) return;
    this.#slots.delete(e.id);
    const { libId, order } = slot;
    const item = media.itemsFor(libId).find((i) => i.order === order);
    if (item && item.state !== "skipped" && item.state !== "failed") {
      if (this.#stopping) {
        media.update(libId, order, { state: "cancelled", force: undefined, formatOverride: undefined });
        this.#record(libId, item, "cancelled");
      } else if (e.success) {
        media.update(libId, order, { state: "completed", progress: 100, force: undefined, formatOverride: undefined });
        this.#record(libId, item, "completed");
        log.add("app", "info", `Kész: ${item.title}`);
      } else {
        const err = item.error ?? "A letöltés hibával lépett ki (lásd a napló yt-dlp sorait).";
        const patch = failurePatch(item, config.config.global.autoRetryFailed, err);
        // Auto-retry visszasorolásnál a force/formatOverride megmarad, hogy a kör
        // ugyanazt a műveletet ismételje; végleges hibánál törlődnek.
        const clears = patch.state === "queued" ? {} : { force: undefined, formatOverride: undefined };
        media.update(libId, order, { ...patch, ...clears });
        if (patch.state === "queued") {
          log.add("app", "warn", `Sikertelen, újrapróbálás (${patch.attempts}.): ${item.title}`);
        } else {
          // Csak a végleges hiba kerül az előzményekbe — az auto-retry köztes körei nem.
          this.#record(libId, { ...item, ...patch }, "failed", err);
          log.add("app", "error", `Hiba: ${item.title} — ${err}`);
        }
      }
    }
    void media.persistCache(libId);
    this.#onSlotSettled();
  }

  /** Nincs sem futó, sem await-közbeni indítás alatt lévő tétel. */
  #idle(): boolean {
    return this.#slots.size === 0 && this.#pendingStarts === 0;
  }

  /** Egy slot felszabadulása után: leállításnál lezárás (ha üres), különben feltöltés. */
  #onSlotSettled(): void {
    if (this.#stopping) {
      // A leállás akkor zárul, ha már nincs futó ÉS nincs await-közbeni indítás sem.
      if (this.#idle()) {
        this.#stopping = false;
        this.#resetSession();
        log.add("app", "info", "A letöltés leállítva.");
      }
    } else {
      this.#fillSlots();
      if (this.#idle()) {
        log.add("app", "info", "A letöltési sor kiürült.");
        this.#notifyQueueDone();
      }
    }
  }

  /** Sor-vége Windows-értesítés (ha engedélyezett és volt tényleges letöltés). */
  #notifyQueueDone(): void {
    if (this.#hadActivity && config.config.global.notifications) {
      const parts = [`${this.#sessionDone} kész`];
      if (this.#sessionFailed > 0) parts.push(`${this.#sessionFailed} hiba`);
      void notify("Letöltés befejezve", parts.join(" · "));
    }
    this.#resetSession();
  }

  #resetSession(): void {
    this.#sessionDone = 0;
    this.#sessionFailed = 0;
    this.#hadActivity = false;
  }

  /** Terminális kimenet rögzítése az előzményekbe (best-effort — hibája nem tör UI-t). */
  #record(libId: string, item: MediaItem, outcome: HistoryOutcome, error?: string): void {
    if (outcome === "completed") this.#sessionDone++;
    if (outcome === "failed") this.#sessionFailed++;
    const lib = config.config.libraries.find((l) => l.id === libId);
    const entry = historyEntryFor({
      at: new Date().toISOString(),
      libId,
      libName: lib?.name ?? libId,
      item,
      outcome,
      error,
    });
    appendHistory(serializeHistoryEntry(entry)).catch(() => {
      // az előzmény-írás hibája nem akadályozhatja a letöltést
    });
  }
}

export const downloads = new DownloadsStore();
