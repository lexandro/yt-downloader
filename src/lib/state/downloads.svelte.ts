// Letöltés-vezérlés könyvtáranként. MVP: egyszerre egy aktív médiatétel. A tiszta
// döntéseket a core/queue és core/ytdlp végzi; ez a store köti össze az ipc-vel
// (yt-dlp indítás + process-eventek), tartja a per-könyvtár médialistát, és
// perzisztálja az állapotot + metaadatot (cache/<id>.json), hogy újraindítás /
// frissítés után ne vesszen el (és ne kelljen újra metaadatot lekérni).

import type { MediaItem, DownloadState } from "../core/domain/media";
import type { LibraryConfig } from "../core/domain/library";
import type { ProcessOutput, ProcessExit } from "../ipc";
import { parseUrlList, extractUrls } from "../core/urllist/url-list";
import { extractYouTubeId } from "../core/urllist/youtube";
import { diffPlaylist } from "../core/playlist/diff";
import { effectiveSettings } from "../core/config/effective";
import { orderedLibraries } from "../core/library/library-ops";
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
  fetchPlaylist,
  runYtdlp,
  cancelProcess,
  onProcessOutput,
  onProcessExit,
  readLibraryCache,
  writeLibraryCache,
  pathExists,
  openPath,
} from "../ipc";

/** Per-könyvtár frissítési meta (sidebar/fejléc jelöléshez). */
export type LibraryMeta = { newCount: number; removed: number; unavailable: number; lastCheck: string };

// Betöltéskor megőrzött (nem futásidejű) állapotok; a többi „nincs letöltve"-re esik.
const PRESERVE: DownloadState[] = ["completed", "skipped", "failed", "missing"];

class DownloadsStore {
  byLib = $state<Record<string, MediaItem[]>>({});
  libMeta = $state<Record<string, LibraryMeta>>({});
  activeLib = $state<string | null>(null);

  #activeId: number | null = null;
  #activeOrder: number | null = null;
  #cancelled = false;
  #ready = false;

  itemsFor(libId: string): MediaItem[] {
    return this.byLib[libId] ?? [];
  }

  metaFor(libId: string): LibraryMeta | undefined {
    return this.libMeta[libId];
  }

  get downloading(): boolean {
    return this.activeLib !== null;
  }

  get active(): MediaItem | null {
    if (this.activeLib === null || this.#activeOrder === null) return null;
    return this.itemsFor(this.activeLib).find((i) => i.order === this.#activeOrder) ?? null;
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

  /**
   * Médialista betöltése: forráslista + cache összefésülése. A cache-ből megőrizzük
   * a végleges állapotot és a metaadatot; csak az új (cím nélküli) tételekre kérünk
   * metaadatot, és ellenőrizzük a hiányzó (törölt) fájlokat.
   */
  async loadLibrary(library: LibraryConfig, reload = false): Promise<void> {
    if (!reload && this.byLib[library.id]) return;
    if (library.sourceType === "playlist") {
      await this.#loadPlaylist(library);
      return;
    }
    const [srcText, cacheText] = await Promise.all([
      readSourceList(library.id).catch(() => "" as string | null),
      readLibraryCache(library.id).catch(() => null),
    ]);
    const urls = extractUrls(parseUrlList(srcText ?? ""));
    const cached = this.#parseCache(cacheText);
    const byUrl = new Map(cached.map((c) => [c.url, c] as const));
    const byId = new Map(cached.filter((c) => c.videoId).map((c) => [c.videoId as string, c] as const));

    this.byLib[library.id] = urls.map((url, i) => {
      const vid = extractYouTubeId(url);
      const prev = byUrl.get(url) ?? (vid ? byId.get(vid) : undefined);
      if (prev) {
        const state: DownloadState = PRESERVE.includes(prev.state) ? prev.state : "pending";
        return {
          ...prev,
          order: i + 1,
          url,
          state,
          progress: state === "completed" ? 100 : undefined,
          speed: undefined,
          eta: undefined,
          force: undefined,
        };
      }
      return { order: i + 1, url, title: url, state: "pending" as const };
    });
    log.add("app", "info", `Könyvtár betöltve: ${library.name} — ${urls.length} URL a forráslistából.`);

    await this.#checkMissing(library.id);

    // Metaadat CSAK az ismeretlen (cím nélküli) tételekre — a cache-elt hossz/cím marad.
    const needMeta = this.itemsFor(library.id).filter((it) => !it.videoId).map((it) => it.url);
    if (needMeta.length > 0) void this.#fillMetadata(library.id, needMeta);
  }

  /** Playlist-könyvtár betöltése: flat-lekérés → diff a cache-szel → lista + meta. */
  async #loadPlaylist(library: LibraryConfig): Promise<void> {
    if (!library.playlistUrl) {
      this.byLib[library.id] = [];
      return;
    }
    const cached = this.#parseCache(await readLibraryCache(library.id).catch(() => null));
    log.add("app", "info", `Playlist frissítése: ${library.name}…`);
    let entries;
    try {
      entries = await fetchPlaylist(config.config.toolchain, library.playlistUrl);
    } catch (e) {
      log.add("app", "error", `Playlist-lekérés hiba: ${toAppError(e).technicalDetails ?? toAppError(e).message}`);
      if (!this.byLib[library.id]) this.byLib[library.id] = cached; // utolsó ismert állapot
      return;
    }
    const diff = diffPlaylist(entries, cached);
    this.byLib[library.id] = diff.items;
    this.libMeta[library.id] = {
      newCount: diff.newCount,
      removed: diff.removedCount,
      unavailable: diff.unavailableCount,
      lastCheck: new Date().toLocaleTimeString("hu-HU"),
    };
    log.add(
      "app",
      "info",
      `Playlist kész: ${entries.length} elem · ${diff.newCount} új${diff.removedCount ? ` · ${diff.removedCount} eltávolítva` : ""}${diff.unavailableCount ? ` · ${diff.unavailableCount} nem elérhető` : ""}.`,
    );
    await this.#checkMissing(library.id);
    void this.#persistCache(library.id);
  }

  #parseCache(text: string | null): MediaItem[] {
    if (!text) return [];
    try {
      const data = JSON.parse(text);
      return Array.isArray(data)
        ? data.filter((x): x is MediaItem => typeof x?.url === "string")
        : [];
    } catch {
      return [];
    }
  }

  async #persistCache(libId: string): Promise<void> {
    try {
      await writeLibraryCache(libId, JSON.stringify(this.itemsFor(libId)));
    } catch {
      // a mentési hiba nem töri meg a UI-t
    }
  }

  /** A „completed" tételek fájljának ellenőrzése; ha törölték, „missing" lesz. */
  async #checkMissing(libId: string): Promise<void> {
    const items = this.itemsFor(libId);
    let changed = false;
    const next = await Promise.all(
      items.map(async (it) => {
        if ((it.state === "completed" || it.state === "skipped") && it.outputPath) {
          const exists = await pathExists(it.outputPath).catch(() => true);
          if (!exists) {
            changed = true;
            return { ...it, state: "missing" as const };
          }
        }
        return it;
      }),
    );
    if (changed) {
      this.byLib[libId] = next;
      void this.#persistCache(libId);
      log.add("app", "warn", "Egy vagy több korábban letöltött fájl hiányzik a lemezről.");
    }
  }

  async #fillMetadata(libId: string, urls: string[]): Promise<void> {
    if (urls.length === 0) return;
    log.add("app", "info", `Metaadatok lekérése ${urls.length} URL-re (yt-dlp --dump-json)…`);
    try {
      const metas = await fetchMetadata(config.config.toolchain, urls);
      log.add("app", "info", `Metaadat-lekérés kész: ${metas.length}/${urls.length} elem.`);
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
      void this.#persistCache(libId);
    } catch (e) {
      log.add("app", "error", `Metaadat-lekérés hiba: ${toAppError(e).technicalDetails ?? toAppError(e).message}`);
    }
  }

  start(library: LibraryConfig): void {
    this.byLib[library.id] = enqueueAll(this.itemsFor(library.id));
    const queued = this.itemsFor(library.id).filter((i) => i.state === "queued").length;
    log.add("app", "info", `Letöltés indítása kérve: ${library.name} — ${queued} tétel a sorban.`);
    this.#cancelled = false;
    if (this.activeLib === null) void this.#processNext(library.id);
    else log.add("app", "info", "Már fut egy letöltés — a többi a sorba került.");
  }

  retry(library: LibraryConfig): void {
    this.byLib[library.id] = retryFailed(this.itemsFor(library.id));
    this.#cancelled = false;
    if (this.activeLib === null) void this.#processNext(library.id);
  }

  /** Egy könyvtár frissítése (playlist újralekérés / URL-lista + metaadat). */
  async refreshLibrary(library: LibraryConfig): Promise<void> {
    await this.loadLibrary(library, true);
  }

  /** Több könyvtár frissítése egymás után (globális frissítés). */
  async refreshMany(libraries: LibraryConfig[]): Promise<void> {
    for (const lib of libraries) await this.loadLibrary(lib, true);
  }

  // Globális frissítés összesítője (09. képernyő).
  refreshing = $state(false);
  refreshSummary = $state<
    { id: string; name: string; newCount: number; error: boolean }[] | null
  >(null);

  /** Minden könyvtár frissítése, majd az eredmény összesítése (áttekintéshez). */
  async runGlobalRefresh(): Promise<void> {
    const libs = orderedLibraries(config.config);
    this.refreshing = true;
    this.refreshSummary = null;
    for (const lib of libs) await this.loadLibrary(lib, true).catch(() => {});
    this.refreshSummary = libs.map((lib) => {
      const items = this.itemsFor(lib.id);
      return {
        id: lib.id,
        name: lib.name,
        newCount: items.filter((i) => i.state === "pending").length,
        error: items.some((i) => i.state === "failed"),
      };
    });
    this.refreshing = false;
  }

  /** Az összes frissített könyvtár új elemeinek letöltése (az összesítőből). */
  downloadAllNew(): void {
    void this.refreshAndDownload(orderedLibraries(config.config));
  }

  /** Frissítés + az új elemek letöltése a megadott könyvtárakra (globális művelet). */
  async refreshAndDownload(libraries: LibraryConfig[]): Promise<void> {
    await this.refreshMany(libraries);
    for (const lib of libraries) this.byLib[lib.id] = enqueueAll(this.itemsFor(lib.id));
    this.#cancelled = false;
    if (this.activeLib === null) {
      const next = this.#pickNextLib();
      if (next) void this.#processNext(next);
    }
  }

  /** Egy tetszőleges könyvtár, amelynek van sorban álló tétele (globális folytatáshoz). */
  #pickNextLib(): string | null {
    for (const libId of Object.keys(this.byLib)) {
      if (nextQueuedIndex(this.itemsFor(libId)) >= 0) return libId;
    }
    return null;
  }

  /** Egy tétel kényszerített újraletöltése (archívum figyelmen kívül) — pl. törölt fájl. */
  forceRedownload(library: LibraryConfig, order: number): void {
    this.#update(library.id, order, { state: "queued", force: true, error: undefined, progress: undefined });
    this.#cancelled = false;
    if (this.activeLib === null) void this.#processNext(library.id);
  }

  /** Egy tétel manuális kihagyása (nem tölti le). */
  skip(library: LibraryConfig, order: number): void {
    this.#update(library.id, order, { state: "skipped" });
    void this.#persistCache(library.id);
  }

  /** A letöltött fájl megnyitása a rendszer alapértelmezett lejátszójával. */
  async openFile(item: MediaItem): Promise<void> {
    if (item.outputPath) await openPath(item.outputPath).catch(() => {});
  }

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
      // Ennek a könyvtárnak kiürült a sora — folytatás egy másik könyvtárral (globális).
      const nextLib = this.#pickNextLib();
      if (nextLib && nextLib !== libId && !this.#cancelled) {
        void this.#processNext(nextLib);
        return;
      }
      log.add("app", "info", "A letöltési sor kiürült.");
      this.#finishRun();
      return;
    }
    const item = this.itemsFor(libId)[idx];
    const order = item.order;
    this.activeLib = libId;
    this.#activeOrder = order;
    this.#update(libId, order, { state: "resolving", progress: undefined, error: undefined });
    try {
      const settings = effectiveSettings(config.config, library);
      const args = buildArguments({
        settings,
        sourceType: library.sourceType,
        targetFolder: library.targetFolder,
        index: settings.numberingStart + idx,
        url: item.url,
        force: item.force,
      });
      log.add("app", "info", `Letöltés indítása: ${item.title}${item.force ? " (újraletöltés)" : ""}`);
      this.#activeId = await runYtdlp(config.config.toolchain, args);
      log.add("app", "debug", `yt-dlp folyamat elindult (id=${this.#activeId}).`);
    } catch (e) {
      const err = toAppError(e);
      this.#update(libId, order, { state: "failed", error: err.message, force: undefined });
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
          this.#update(libId, order, { state: "cancelled", force: undefined });
        } else if (e.success) {
          this.#update(libId, order, { state: "completed", progress: 100, force: undefined });
          log.add("app", "info", `Kész: ${item.title}`);
        } else {
          const err = item.error ?? "A letöltés hibával lépett ki (lásd a napló yt-dlp sorait).";
          this.#update(libId, order, { state: "failed", error: err, force: undefined });
          log.add("app", "error", `Hiba: ${item.title} — ${err}`);
        }
      }
      void this.#persistCache(libId);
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
