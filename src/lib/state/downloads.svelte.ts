// Letöltés-vezérlés könyvtáranként. MVP: egyszerre egy aktív médiatétel. A tiszta
// döntéseket a core/queue és core/ytdlp végzi; ez a store köti össze az ipc-vel
// (yt-dlp indítás + process-eventek), és tartja a per-könyvtár médialistát.

import type { MediaItem } from "../core/domain/media";
import type { LibraryConfig } from "../core/domain/library";
import type { ProcessOutput, ProcessExit } from "../ipc";
import { parseUrlList, extractUrls } from "../core/urllist/url-list";
import { extractYouTubeId } from "../core/urllist/youtube";
import { effectiveSettings } from "../core/config/effective";
import { buildArguments } from "../core/ytdlp/buildArguments";
import { parseProgressLine } from "../core/ytdlp/parseProgress";
import { applyProgressEvent, nextQueuedIndex, enqueueAll, retryFailed } from "../core/queue/queue";
import { formatDuration } from "../core/format/duration";
import { toAppError } from "../core/errors/app-error";
import { config } from "./config.svelte";
import { log } from "./log.svelte";
import {
  readSourceList,
  fetchMetadata,
  libraryArchivePath,
  runYtdlp,
  cancelProcess,
  onProcessOutput,
  onProcessExit,
} from "../ipc";

class DownloadsStore {
  byLib = $state<Record<string, MediaItem[]>>({});
  activeLib = $state<string | null>(null);

  #activeId: number | null = null;
  #activeOrder: number | null = null;
  #cancelled = false;
  #ready = false;

  itemsFor(libId: string): MediaItem[] {
    return this.byLib[libId] ?? [];
  }

  get downloading(): boolean {
    return this.activeLib !== null;
  }

  /** Az éppen aktív tétel (a státuszsorhoz), vagy null. */
  get active(): MediaItem | null {
    if (this.activeLib === null || this.#activeOrder === null) return null;
    return this.itemsFor(this.activeLib).find((i) => i.order === this.#activeOrder) ?? null;
  }

  /** A process-eventekre való feliratkozás (egyszer, induláskor). */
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

  /** Egy könyvtár médialistájának betöltése (URL-lista → tételek + metadata). */
  async loadLibrary(library: LibraryConfig, reload = false): Promise<void> {
    if (!reload && this.byLib[library.id]) return;
    if (library.sourceType !== "url-list") {
      this.byLib[library.id] = [];
      return;
    }
    let text = "";
    try {
      text = (await readSourceList(library.id)) ?? "";
    } catch {
      text = "";
    }
    const urls = extractUrls(parseUrlList(text));
    this.byLib[library.id] = urls.map((url, i) => ({
      order: i + 1,
      url,
      title: url,
      state: "pending" as const,
    }));
    log.add("app", "info", `Könyvtár betöltve: ${library.name} — ${urls.length} URL a forráslistából.`);
    void this.#fillMetadata(library.id, urls);
  }

  async #fillMetadata(libId: string, urls: string[]): Promise<void> {
    if (urls.length === 0) return;
    log.add("app", "info", `Metaadatok lekérése ${urls.length} URL-re (yt-dlp --dump-json)…`);
    try {
      const metas = await fetchMetadata(config.config.toolchain, urls);
      log.add("app", "info", `Metaadat-lekérés kész: ${metas.length}/${urls.length} elem.`);
      // Párosítás elsődlegesen videó-azonosító, másodlagosan az eredeti URL alapján
      // (a beillesztett és a kanonikus URL gyakran eltér).
      const byId = new Map(metas.filter((m) => m.id).map((m) => [m.id, m]));
      const byUrl = new Map(metas.map((m) => [m.url, m]));
      this.byLib[libId] = this.itemsFor(libId).map((it) => {
        const id = extractYouTubeId(it.url);
        const m = (id && byId.get(id)) || byUrl.get(it.url);
        return m
          ? { ...it, title: m.title, videoId: m.id, duration: formatDuration(m.durationSeconds) }
          : it;
      });
      if (metas.length === 0) {
        log.add("app", "warn", "A metaadat-lekérés nem adott eredményt (ellenőrizd a yt-dlp-t és az URL-eket).");
      }
    } catch (e) {
      // offline / nincs yt-dlp / hibás URL — a valódi ok a naplóba kerül.
      log.add("app", "error", `Metaadat-lekérés hiba: ${toAppError(e).technicalDetails ?? toAppError(e).message}`);
    }
  }

  /** Letöltés indítása: a nem-kész tételek sorba állítása, majd feldolgozás. */
  start(library: LibraryConfig): void {
    this.byLib[library.id] = enqueueAll(this.itemsFor(library.id));
    const queued = this.itemsFor(library.id).filter((i) => i.state === "queued").length;
    log.add("app", "info", `Letöltés indítása kérve: ${library.name} — ${queued} tétel a sorban.`);
    this.#cancelled = false;
    if (this.activeLib === null) void this.#processNext(library.id);
    else log.add("app", "info", "Már fut egy letöltés — a többi a sorba került.");
  }

  /** Sikertelenek újrapróbálása. */
  retry(library: LibraryConfig): void {
    this.byLib[library.id] = retryFailed(this.itemsFor(library.id));
    this.#cancelled = false;
    if (this.activeLib === null) void this.#processNext(library.id);
  }

  /** Az aktív letöltés megszakítása (a sor leáll). */
  async cancelActive(): Promise<void> {
    this.#cancelled = true;
    if (this.#activeId !== null) await cancelProcess(this.#activeId).catch(() => {});
  }

  async #processNext(libId: string): Promise<void> {
    const library = config.config.libraries.find((l) => l.id === libId);
    if (!library || this.#cancelled) {
      this.#finishRun();
      return;
    }
    const idx = nextQueuedIndex(this.itemsFor(libId));
    if (idx < 0) {
      log.add("app", "info", "A letöltési sor kiürült.");
      this.#finishRun();
      return;
    }
    const item = this.itemsFor(libId)[idx];
    const order = item.order;
    const url = item.url;
    this.activeLib = libId;
    this.#activeOrder = order;
    this.#update(libId, order, { state: "resolving", progress: undefined, error: undefined });
    try {
      const settings = effectiveSettings(config.config, library);
      const archivePath = await libraryArchivePath(libId);
      const args = buildArguments({
        settings,
        sourceType: library.sourceType,
        targetFolder: library.targetFolder,
        archivePath,
        index: settings.numberingStart + idx,
        url,
      });
      log.add("app", "info", `Letöltés indítása: ${item.title}`);
      this.#activeId = await runYtdlp(config.config.toolchain, args);
      log.add("app", "debug", `yt-dlp folyamat elindult (id=${this.#activeId}).`);
    } catch (e) {
      const err = toAppError(e);
      this.#update(libId, order, { state: "failed", error: err.message });
      log.add("app", "error", `Nem sikerült elindítani: ${item.title} — ${err.technicalDetails ?? err.message}`);
      this.#activeId = null;
      void this.#processNext(libId);
    }
  }

  #onOutput(e: ProcessOutput): void {
    if (e.id !== this.#activeId || this.activeLib === null || this.#activeOrder === null) return;
    const ev = parseProgressLine(e.line);
    if (!ev) return;
    const item = this.itemsFor(this.activeLib).find((i) => i.order === this.#activeOrder);
    if (item) this.#update(this.activeLib, this.#activeOrder, applyProgressEvent(item, ev));
  }

  #onExit(e: ProcessExit): void {
    if (e.id !== this.#activeId) return;
    const libId = this.activeLib;
    const order = this.#activeOrder;
    if (libId !== null && order !== null) {
      const item = this.itemsFor(libId).find((i) => i.order === order);
      if (item && item.state !== "skipped" && item.state !== "failed") {
        if (this.#cancelled) {
          this.#update(libId, order, { state: "cancelled" });
        } else if (e.success) {
          this.#update(libId, order, { state: "completed", progress: 100 });
          log.add("app", "info", `Kész: ${item.title}`);
        } else {
          const err = item.error ?? "A letöltés hibával lépett ki (lásd a napló yt-dlp sorait).";
          this.#update(libId, order, { state: "failed", error: err });
          log.add("app", "error", `Hiba: ${item.title} — ${err}`);
        }
      }
    }
    this.#activeId = null;
    const cont = this.activeLib;
    this.activeLib = null;
    this.#activeOrder = null;
    if (cont && !this.#cancelled) void this.#processNext(cont);
    else this.#cancelled = false;
  }

  #finishRun(): void {
    this.activeLib = null;
    this.#activeId = null;
    this.#activeOrder = null;
    this.#cancelled = false;
  }

  #update(libId: string, order: number, patch: Partial<MediaItem>): void {
    this.byLib[libId] = this.itemsFor(libId).map((it) =>
      it.order === order ? { ...it, ...patch } : it,
    );
  }
}

export const downloads = new DownloadsStore();
