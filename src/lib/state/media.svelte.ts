// Per-könyvtár médialisták állapota: betöltés (URL-lista/playlist), cache-
// perzisztálás, metaadat-kitöltés, hiányzó fájl felismerés, lista-műveletek
// (hozzáadás, átrendezés, kihagyás). A letöltés-vezérlés (slotok, sor) a
// downloads store dolga — az ezen a store-on keresztül írja a tétel-állapotokat.

import type { MediaItem } from "../core/domain/media";
import type { LibraryConfig } from "../core/domain/library";
import { parseUrlList, extractUrls, reorderUrls, serializeUrlList, appendUrls } from "../core/urllist/url-list";
import { extractYouTubeId } from "../core/urllist/youtube";
import { diffPlaylist } from "../core/playlist/diff";
import { mergeSourceWithCache, parseCacheText } from "../core/library/merge";
import { orderedLibraries } from "../core/library/library-ops";
import { activeCount } from "../core/queue/scheduler";
import { formatDuration } from "../core/format/duration";
import { toAppError } from "../core/errors/app-error";
import { config } from "./config.svelte";
import { log } from "./log.svelte";
import {
  readSourceList,
  writeSourceList,
  fetchMetadata,
  fetchPlaylist,
  readLibraryCache,
  writeLibraryCache,
  pathExists,
  openPath,
} from "../ipc";

/** Per-könyvtár frissítési meta (sidebar/fejléc jelöléshez). */
export type LibraryMeta = { newCount: number; removed: number; unavailable: number; lastCheck: string };

class MediaStore {
  byLib = $state<Record<string, MediaItem[]>>({});
  libMeta = $state<Record<string, LibraryMeta>>({});

  // Globális frissítés összesítője (09. képernyő).
  refreshing = $state(false);
  refreshSummary = $state<
    { id: string; name: string; newCount: number; error: boolean }[] | null
  >(null);

  itemsFor(libId: string): MediaItem[] {
    return this.byLib[libId] ?? [];
  }

  metaFor(libId: string): LibraryMeta | undefined {
    return this.libMeta[libId];
  }

  /** Egy tétel mezőinek frissítése (a letöltő-motor is ezen keresztül ír). */
  update(libId: string, order: number, patch: Partial<MediaItem>): void {
    this.byLib[libId] = this.itemsFor(libId).map((it) =>
      it.order === order ? { ...it, ...patch } : it,
    );
  }

  /** A lista mentése a cache-be (best-effort — a hibája nem töri meg a UI-t). */
  async persistCache(libId: string): Promise<void> {
    try {
      await writeLibraryCache(libId, JSON.stringify(this.itemsFor(libId)));
    } catch {
      // a mentési hiba nem töri meg a UI-t
    }
  }

  /**
   * Médialista betöltése: forráslista + cache összefésülése (core/library/merge).
   * Csak az új (cím nélküli) tételekre kérünk metaadatot, és ellenőrizzük a
   * hiányzó (törölt) fájlokat.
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
    this.byLib[library.id] = mergeSourceWithCache(urls, parseCacheText(cacheText));
    log.add("app", "info", `Könyvtár betöltve: ${library.name} — ${urls.length} URL a forráslistából.`);

    await this.#checkMissing(library.id);

    // Metaadat CSAK az ismeretlen (cím nélküli) tételekre — a cache-elt hossz/cím marad.
    const needMeta = this.itemsFor(library.id).filter((it) => !it.videoId).map((it) => it.url);
    if (needMeta.length > 0) void this.#fillMetadata(library.id, needMeta);
  }

  /** Egy könyvtár frissítése (playlist újralekérés / URL-lista + metaadat). */
  async refreshLibrary(library: LibraryConfig): Promise<void> {
    await this.loadLibrary(library, true);
  }

  /** Több könyvtár frissítése egymás után (globális frissítés). */
  async refreshMany(libraries: LibraryConfig[]): Promise<void> {
    for (const lib of libraries) await this.loadLibrary(lib, true);
  }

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

  /**
   * Hálózatmentes betöltés a duplikátum-kereséshez: ha a könyvtár még nincs
   * memóriában, a mentett cache-t tölti be; cache nélküli URL-listánál a
   * forrásfájlból épít tételeket (videoId az URL-ből — metaadat-lekérés nélkül).
   */
  async primeFromCache(library: LibraryConfig): Promise<void> {
    if (this.byLib[library.id]) return;
    const cached = parseCacheText(await readLibraryCache(library.id).catch(() => null));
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
    void this.persistCache(library.id);
  }

  /** Egy tétel manuális kihagyása (nem tölti le). */
  skip(library: LibraryConfig, order: number): void {
    this.update(library.id, order, { state: "skipped" });
    void this.persistCache(library.id);
  }

  /** Egy sorban álló tétel prioritásának állítása (nagyobb = előbb indul). */
  setPriority(libId: string, order: number, priority: number): void {
    this.update(libId, order, { priority });
  }

  /** A letöltött fájl megnyitása a rendszer alapértelmezett lejátszójával. */
  async openFile(item: MediaItem): Promise<void> {
    if (item.outputPath) await openPath(item.outputPath).catch(() => {});
  }

  /** Playlist-könyvtár betöltése: flat-lekérés → diff a cache-szel → lista + meta. */
  async #loadPlaylist(library: LibraryConfig): Promise<void> {
    if (!library.playlistUrl) {
      this.byLib[library.id] = [];
      return;
    }
    const cached = parseCacheText(await readLibraryCache(library.id).catch(() => null));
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
    void this.persistCache(library.id);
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
      void this.persistCache(libId);
      log.add("app", "warn", "Egy vagy több korábban letöltött fájl hiányzik a lemezről.");
    }
  }

  /** Metaadat-kitöltés a megadott URL-ekre (cím, videoId, hossz). */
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
      void this.persistCache(libId);
    } catch (e) {
      log.add("app", "error", `Metaadat-lekérés hiba: ${toAppError(e).technicalDetails ?? toAppError(e).message}`);
    }
  }
}

export const media = new MediaStore();
