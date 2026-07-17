// Letöltés-vezérlés könyvtáranként. MVP: egyszerre egy aktív médiatétel. A tiszta
// döntéseket a core/queue és core/ytdlp végzi; ez a store köti össze az ipc-vel
// (yt-dlp indítás + process-eventek), tartja a per-könyvtár médialistát, és
// perzisztálja az állapotot + metaadatot (cache/<id>.json), hogy újraindítás /
// frissítés után ne vesszen el (és ne kelljen újra metaadatot lekérni).

import type { MediaItem, DownloadState, FormatOverride } from "../core/domain/media";
import type { LibraryConfig } from "../core/domain/library";
import type { ProcessOutput, ProcessExit } from "../ipc";
import { parseUrlList, extractUrls, reorderUrls, serializeUrlList, appendUrls } from "../core/urllist/url-list";
import { extractYouTubeId } from "../core/urllist/youtube";
import { diffPlaylist } from "../core/playlist/diff";
import { effectiveSettings } from "../core/config/effective";
import { orderedLibraries } from "../core/library/library-ops";
import { buildArguments } from "../core/ytdlp/buildArguments";
import { parseProgressLine } from "../core/ytdlp/parseProgress";
import { applyFormatOverride } from "../core/ytdlp/formatOverride";
import { applyProgressEvent, enqueueAll, retryFailed, failurePatch } from "../core/queue/queue";
import { selectStartable, totalActive, activeCount } from "../core/queue/scheduler";
import { formatDuration } from "../core/format/duration";
import { historyEntryFor, serializeHistoryEntry, type HistoryOutcome } from "../core/history/history";
import { toAppError } from "../core/errors/app-error";
import { config } from "./config.svelte";
import { log } from "./log.svelte";
import {
  readSourceList,
  writeSourceList,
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
  appendHistory,
  notify,
} from "../ipc";

/** Per-könyvtár frissítési meta (sidebar/fejléc jelöléshez). */
export type LibraryMeta = { newCount: number; removed: number; unavailable: number; lastCheck: string };

// Betöltéskor megőrzött (nem futásidejű) állapotok; a többi „nincs letöltve"-re esik.
const PRESERVE: DownloadState[] = ["completed", "skipped", "failed", "missing"];

class DownloadsStore {
  byLib = $state<Record<string, MediaItem[]>>({});
  libMeta = $state<Record<string, LibraryMeta>>({});
  /** Szüneteltetve: nem indul új tétel, de a már futók befejeződnek (nem megszakítás). */
  paused = $state(false);

  // Aktív processzek: yt-dlp folyamat-id → melyik könyvtár melyik tétele. Nem $state:
  // csak belső event-routinghoz kell; a UI-reaktivitást a byLib tétel-állapotok adják.
  #slots = new Map<number, { libId: string; order: number }>();
  // Elindított, de még nem slotolt (runYtdlp await alatti) tételek száma. A „minden kész /
  // minden leállt" döntésnél ez is számít, különben egy await-közbeni indítás kimaradna.
  #pendingStarts = 0;
  // Igaz, amíg megszakítás/szüneteltetés fut: nem indítunk új tételt, a kilépők „cancelled".
  #stopping = false;
  #ready = false;
  // A futó menet összesítői a sor-vége értesítéshez (Windows notification).
  #sessionDone = 0;
  #sessionFailed = 0;
  #hadActivity = false;

  itemsFor(libId: string): MediaItem[] {
    return this.byLib[libId] ?? [];
  }

  metaFor(libId: string): LibraryMeta | undefined {
    return this.libMeta[libId];
  }

  /** Fut-e bármelyik letöltés (bármely könyvtárban). */
  get downloading(): boolean {
    return totalActive(this.byLib) > 0;
  }

  /** Összes aktív (slotot foglaló) tétel — a státuszsorhoz. */
  get activeTotal(): number {
    return totalActive(this.byLib);
  }

  /** Fut-e letöltés az adott könyvtárban (a fejléc jelöléséhez). */
  isDownloading(libId: string): boolean {
    return activeCount(this.itemsFor(libId)) > 0;
  }

  /** Egy reprezentatív aktív tétel (a státuszsor sebesség-kijelzőjéhez). */
  get active(): MediaItem | null {
    const running: MediaItem["state"][] = ["downloading", "resolving", "postProcessing", "writingMetadata"];
    for (const items of Object.values(this.byLib)) {
      const it = items.find((i) => running.includes(i.state));
      if (it) return it;
    }
    return null;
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
    this.#stopping = false;
    this.paused = false;
    this.#fillSlots();
  }

  retry(library: LibraryConfig): void {
    this.byLib[library.id] = retryFailed(this.itemsFor(library.id));
    this.#stopping = false;
    this.paused = false;
    this.#fillSlots();
  }

  /** Minden könyvtár sikertelen tételeinek újrapróbálása (globális művelet). */
  retryAllFailed(): void {
    for (const libId of Object.keys(this.byLib)) {
      this.byLib[libId] = retryFailed(this.itemsFor(libId));
    }
    this.#stopping = false;
    this.paused = false;
    this.#fillSlots();
  }

  /** Van-e bárhol sikertelen tétel (a globális „újrapróbálás" engedélyezéséhez). */
  get hasFailed(): boolean {
    return Object.values(this.byLib).some((items) => items.some((i) => i.state === "failed"));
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
    this.#stopping = false;
    this.paused = false;
    this.#fillSlots();
  }

  /**
   * Egy tétel kényszerített újraletöltése (archívum figyelmen kívül) — pl. törölt
   * fájl, vagy más formátumban kért újraletöltés (`formatOverride`).
   */
  forceRedownload(library: LibraryConfig, order: number, formatOverride?: FormatOverride): void {
    this.#update(library.id, order, {
      state: "queued",
      force: true,
      formatOverride,
      error: undefined,
      progress: undefined,
    });
    this.#stopping = false;
    this.paused = false;
    this.#fillSlots();
  }

  /** Egy sorban álló tétel prioritásának állítása (nagyobb = előbb indul). */
  setPriority(libId: string, order: number, priority: number): void {
    this.#update(libId, order, { priority });
  }

  /**
   * Egy URL-listás tétel áthelyezése a listában (drag&drop). A sorrend a
   * `sources/<id>.txt`-be íródik (komment-megőrzéssel). Aktív letöltés közben tiltott,
   * hogy a futó tétel ne ugorjon pozíciót (és ne törjön az order szerinti event-routing).
   */
  async reorderItem(library: LibraryConfig, from: number, to: number): Promise<void> {
    if (library.sourceType !== "url-list" || from === to) return;
    if (activeCount(this.itemsFor(library.id)) > 0) return;
    const items = [...this.itemsFor(library.id)];
    if (from < 0 || to < 0 || from >= items.length || to >= items.length) return;
    // 1) UI-lista átrendezése + újraszámozás (order = pozíció).
    const [moved] = items.splice(from, 1);
    items.splice(to, 0, moved);
    this.byLib[library.id] = items.map((it, i) => ({ ...it, order: i + 1 }));
    // 2) Forrásfájl átrendezése ugyanígy (komment-megőrzéssel) és mentése.
    try {
      const text = (await readSourceList(library.id)) ?? "";
      await writeSourceList(library.id, serializeUrlList(reorderUrls(parseUrlList(text), from, to)));
    } catch (e) {
      log.add("app", "error", `A forráslista sorrendjének mentése nem sikerült: ${toAppError(e).message}`);
    }
    void this.#persistCache(library.id);
  }

  /** Egy tétel előrevétele: a könyvtár legmagasabb prioritása fölé emeli, majd feltölti a slotokat. */
  bumpToFront(libId: string, order: number): void {
    const maxP = this.itemsFor(libId).reduce((m, it) => Math.max(m, it.priority ?? 0), 0);
    this.#update(libId, order, { priority: maxP + 1 });
    this.#fillSlots();
  }

  /**
   * Hálózatmentes betöltés a duplikátum-kereséshez: ha a könyvtár még nincs
   * memóriában, a mentett cache-t tölti be; cache nélküli URL-listánál a
   * forrásfájlból épít tételeket (videoId az URL-ből — metaadat-lekérés nélkül).
   */
  async primeFromCache(library: LibraryConfig): Promise<void> {
    if (this.byLib[library.id]) return;
    const cached = this.#parseCache(await readLibraryCache(library.id).catch(() => null));
    if (cached.length > 0) {
      this.byLib[library.id] = cached;
      return;
    }
    if (library.sourceType === "url-list") {
      const text = (await readSourceList(library.id).catch(() => null)) ?? "";
      this.byLib[library.id] = extractUrls(parseUrlList(text)).map((url, i) => ({
        order: i + 1,
        url,
        title: url,
        state: "pending" as const,
        videoId: extractYouTubeId(url) ?? undefined,
      }));
    }
  }

  /** URL-ek hozzáfűzése egy URL-listás könyvtárhoz (drag&drop / vágólap-ajánló). */
  async addUrls(library: LibraryConfig, urls: string[]): Promise<number> {
    if (library.sourceType !== "url-list" || urls.length === 0) return 0;
    try {
      const text = (await readSourceList(library.id)) ?? "";
      const { lines, added } = appendUrls(parseUrlList(text), urls);
      if (added === 0) {
        log.add("app", "info", "A hozzáadandó URL-ek már szerepelnek a listában.");
        return 0;
      }
      await writeSourceList(library.id, serializeUrlList(lines));
      await this.loadLibrary(library, true);
      log.add("app", "info", `${added} URL hozzáadva: ${library.name}`);
      return added;
    } catch (e) {
      log.add("app", "error", `URL-hozzáadás sikertelen: ${toAppError(e).message}`);
      return 0;
    }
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

  /** Hard-stop: nem indul új tétel, a futó processzeket azonnal leállítjuk. */
  async cancelActive(): Promise<void> {
    this.#stopping = true;
    this.paused = false;
    const ids = [...this.#slots.keys()];
    await Promise.all(ids.map((id) => cancelProcess(id).catch(() => {})));
    // Ha nem volt aktív processz (pl. szüneteltetett, üres sor), zárjuk le a leállást.
    if (this.#idle()) this.#stopping = false;
  }

  /** A szabad slotok feltöltése a limitek és a prioritás szerint (core/queue/scheduler). */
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

  #fillSlots(): void {
    if (this.#stopping || this.paused) return;
    const g = config.config.global;
    const limit = Math.max(1, g.concurrentDownloads);
    // Könyvtáranként aktív korlát: 0 = nincs külön korlát (a globális limit dönt).
    const perLib = g.maxPerLibraryDownloads > 0 ? g.maxPerLibraryDownloads : limit;
    const libOrder = orderedLibraries(config.config).map((l) => l.id);
    const starts = selectStartable(this.byLib, limit, perLib, libOrder);
    for (const s of starts) void this.#startItem(s.libId, s.order);
  }

  async #startItem(libId: string, order: number): Promise<void> {
    const library = config.config.libraries.find((l) => l.id === libId);
    const item = this.itemsFor(libId).find((i) => i.order === order);
    if (!library || !item) return;
    // Slotfoglalás AZONNAL (resolving + pendingStarts), hogy a párhuzamos indítások ne
    // lépjék túl a limitet, és egy await-közbeni indítás se maradjon ki a leállításból.
    this.#pendingStarts++;
    this.#hadActivity = true;
    this.#update(libId, order, { state: "resolving", progress: undefined, error: undefined });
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
      this.#update(libId, order, { state: "failed", error: err.message, force: undefined, formatOverride: undefined });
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
    const item = this.itemsFor(slot.libId).find((i) => i.order === slot.order);
    if (item) this.#update(slot.libId, slot.order, applyProgressEvent(item, ev));
  }

  #onExit(e: ProcessExit): void {
    const slot = this.#slots.get(e.id);
    if (!slot) return;
    this.#slots.delete(e.id);
    const { libId, order } = slot;
    const item = this.itemsFor(libId).find((i) => i.order === order);
    if (item && item.state !== "skipped" && item.state !== "failed") {
      if (this.#stopping) {
        this.#update(libId, order, { state: "cancelled", force: undefined, formatOverride: undefined });
        this.#record(libId, item, "cancelled");
      } else if (e.success) {
        this.#update(libId, order, { state: "completed", progress: 100, force: undefined, formatOverride: undefined });
        this.#record(libId, item, "completed");
        log.add("app", "info", `Kész: ${item.title}`);
      } else {
        const err = item.error ?? "A letöltés hibával lépett ki (lásd a napló yt-dlp sorait).";
        const patch = failurePatch(item, config.config.global.autoRetryFailed, err);
        // Auto-retry visszasorolásnál a force/formatOverride megmarad, hogy a kör
        // ugyanazt a műveletet ismételje; végleges hibánál törlődnek.
        const clears = patch.state === "queued" ? {} : { force: undefined, formatOverride: undefined };
        this.#update(libId, order, { ...patch, ...clears });
        if (patch.state === "queued") {
          log.add("app", "warn", `Sikertelen, újrapróbálás (${patch.attempts}.): ${item.title}`);
        } else {
          // Csak a végleges hiba kerül az előzményekbe — az auto-retry köztes körei nem.
          this.#record(libId, { ...item, ...patch }, "failed", err);
          log.add("app", "error", `Hiba: ${item.title} — ${err}`);
        }
      }
    }
    void this.#persistCache(libId);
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

  #update(libId: string, order: number, patch: Partial<MediaItem>): void {
    this.byLib[libId] = this.itemsFor(libId).map((it) =>
      it.order === order ? { ...it, ...patch } : it,
    );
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
