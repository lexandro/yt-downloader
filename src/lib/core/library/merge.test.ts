import { describe, expect, it } from "vitest";
import type { MediaItem } from "../domain/media";
import { mergeSourceWithCache, parseCacheText } from "./merge";

const cachedDone: MediaItem = {
  order: 5,
  url: "https://youtu.be/dQw4w9WgXcQ",
  videoId: "dQw4w9WgXcQ",
  title: "Kész szám",
  duration: "3:14",
  state: "completed",
  outputPath: "C:\\Zene\\x.mp3",
};

describe("parseCacheText", () => {
  it("returns items from valid JSON and empty on corrupt/foreign input", () => {
    expect(parseCacheText(JSON.stringify([cachedDone]))).toEqual([cachedDone]);
    expect(parseCacheText(null)).toEqual([]);
    expect(parseCacheText("{törött")).toEqual([]);
    expect(parseCacheText(JSON.stringify({ nem: "tömb" }))).toEqual([]);
    expect(parseCacheText(JSON.stringify([{ nincsUrl: 1 }, cachedDone]))).toEqual([cachedDone]);
  });
});

describe("mergeSourceWithCache", () => {
  it("keeps terminal state and metadata, renumbers by source order", () => {
    const out = mergeSourceWithCache(["https://youtu.be/dQw4w9WgXcQ"], [cachedDone]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      order: 1,
      title: "Kész szám",
      state: "completed",
      progress: 100,
      outputPath: "C:\\Zene\\x.mp3",
    });
  });

  it("matches by videoId when the URL form changed", () => {
    const out = mergeSourceWithCache(
      ["https://www.youtube.com/watch?v=dQw4w9WgXcQ"],
      [cachedDone],
    );
    expect(out[0]?.state).toBe("completed");
    expect(out[0]?.url).toBe("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  });

  it("resets runtime states to pending and clears transient fields", () => {
    const running: MediaItem = {
      ...cachedDone,
      state: "downloading",
      progress: 40,
      speed: "2 MB/s",
      eta: "0:30",
      force: true,
    };
    const out = mergeSourceWithCache(["https://youtu.be/dQw4w9WgXcQ"], [running]);
    expect(out[0]).toMatchObject({ state: "pending", force: undefined, speed: undefined });
    expect(out[0]?.progress).toBeUndefined();
  });

  it("creates fresh pending items for unknown urls", () => {
    const out = mergeSourceWithCache(["https://youtu.be/uj"], [cachedDone]);
    expect(out[0]).toEqual({ order: 1, url: "https://youtu.be/uj", title: "https://youtu.be/uj", state: "pending" });
  });
});
