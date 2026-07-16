import { describe, expect, it } from "vitest";
import { diffPlaylist, type PlaylistEntry } from "./diff";
import type { MediaItem, DownloadState } from "../domain/media";

function entry(id: string, patch: Partial<PlaylistEntry> = {}): PlaylistEntry {
  return {
    id,
    url: `https://youtube.com/watch?v=${id}`,
    title: `Cím ${id}`,
    durationSeconds: 200,
    available: true,
    ...patch,
  };
}

function cachedItem(videoId: string, state: DownloadState): MediaItem {
  return { order: 1, url: `https://youtube.com/watch?v=${videoId}`, videoId, title: `Cím ${videoId}`, state };
}

describe("diffPlaylist", () => {
  it("üres cache-nél minden elem új", () => {
    const d = diffPlaylist([entry("a"), entry("b")], []);
    expect(d.newCount).toBe(2);
    expect(d.items.every((i) => i.state === "pending")).toBe(true);
  });

  it("a már letöltött elemeket megőrzi és nem számolja újnak", () => {
    const d = diffPlaylist([entry("a"), entry("b")], [cachedItem("a", "completed")]);
    expect(d.newCount).toBe(1);
    expect(d.items.find((i) => i.videoId === "a")?.state).toBe("completed");
    expect(d.items.find((i) => i.videoId === "b")?.state).toBe("pending");
  });

  it("a playlist sorrendjét követi és újraszámozza", () => {
    const d = diffPlaylist([entry("x"), entry("y"), entry("z")], []);
    expect(d.items.map((i) => i.order)).toEqual([1, 2, 3]);
  });

  it("a nem elérhető (privát/törölt) elemet failed-ként jelöli", () => {
    const d = diffPlaylist([entry("p", { available: false, title: "[Private video]" })], []);
    expect(d.unavailableCount).toBe(1);
    expect(d.items[0].state).toBe("failed");
    expect(d.newCount).toBe(0);
  });

  it("a playlistből eltűnt (de cache-ben lévő) elemeket eltávolítottként számolja", () => {
    const d = diffPlaylist([entry("a")], [cachedItem("a", "completed"), cachedItem("gone", "completed")]);
    expect(d.removedCount).toBe(1);
    expect(d.items.some((i) => i.videoId === "gone")).toBe(false);
  });

  it("a hiányzó (törölt fájlú) elemet megőrzi missing-ként, nem újként", () => {
    const d = diffPlaylist([entry("a")], [cachedItem("a", "missing")]);
    expect(d.newCount).toBe(0);
    expect(d.items[0].state).toBe("missing");
  });

  it("frissíti a hosszt a friss metaadatból", () => {
    const d = diffPlaylist([entry("a", { durationSeconds: 337 })], []);
    expect(d.items[0].duration).toBe("5:37");
  });
});
