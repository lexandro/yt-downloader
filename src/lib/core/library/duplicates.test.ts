import { describe, expect, it } from "vitest";
import type { MediaItem } from "../domain/media";
import { findDuplicateMedia } from "./duplicates";

function item(order: number, url: string, videoId?: string, title?: string): MediaItem {
  return { order, url, videoId, title: title ?? url, state: "completed" };
}

const NAMES = { a: "Jazz", b: "Rock" };

describe("findDuplicateMedia", () => {
  it("groups the same videoId across libraries", () => {
    const byLib = {
      a: [item(1, "https://youtu.be/x", "x", "Szám X"), item(2, "https://youtu.be/y", "y")],
      b: [item(1, "https://www.youtube.com/watch?v=x", "x", "Szám X")],
    };
    const groups = findDuplicateMedia(byLib, NAMES);
    expect(groups).toHaveLength(1);
    expect(groups[0].key).toBe("x");
    expect(groups[0].entries.map((e) => e.libName)).toEqual(["Jazz", "Rock"]);
  });

  it("detects duplicates within a single library and falls back to URL as key", () => {
    const byLib = {
      a: [item(1, "https://youtu.be/same"), item(2, "https://youtu.be/same")],
    };
    const groups = findDuplicateMedia(byLib, NAMES);
    expect(groups).toHaveLength(1);
    expect(groups[0].key).toBe("https://youtu.be/same");
    expect(groups[0].entries).toHaveLength(2);
  });

  it("prefers a metadata title over the raw URL title", () => {
    const byLib = {
      a: [item(1, "https://youtu.be/x", "x")],
      b: [item(1, "https://youtu.be/x", "x", "Szép cím")],
    };
    // az első előfordulás címe az URL — a csoportcím mégis a beszédesebb legyen
    const groups = findDuplicateMedia(byLib, NAMES);
    expect(groups[0].title).not.toBe("x");
  });

  it("returns empty when everything is unique", () => {
    const byLib = { a: [item(1, "https://a", "a")], b: [item(1, "https://b", "b")] };
    expect(findDuplicateMedia(byLib, NAMES)).toEqual([]);
  });
});
