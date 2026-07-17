import { describe, expect, it } from "vitest";
import type { MediaItem } from "../domain/media";
import {
  historyEntryFor,
  parseHistoryJsonl,
  serializeHistoryEntry,
  type HistoryEntry,
} from "./history";

const item: MediaItem = {
  order: 3,
  title: "Teszt szám",
  url: "https://youtu.be/abc123",
  videoId: "abc123",
  state: "completed",
  format: "mp3",
  outputPath: "C:\\Music\\03 - Teszt szám.mp3",
  sizeBytes: 4_200_000,
  attempts: 2,
};

const base = { at: "2026-07-17T10:00:00.000Z", libId: "lib-1", libName: "Jazz" };

describe("historyEntryFor", () => {
  it("builds a completed entry from a media item", () => {
    const e = historyEntryFor({ ...base, item, outcome: "completed" });
    expect(e).toMatchObject({
      at: base.at,
      libId: "lib-1",
      libName: "Jazz",
      title: "Teszt szám",
      url: "https://youtu.be/abc123",
      videoId: "abc123",
      outcome: "completed",
      format: "mp3",
      sizeBytes: 4_200_000,
      attempts: 2,
    });
  });

  it("prefers the explicit error over the item error", () => {
    const failing = { ...item, error: "régi hiba" };
    const e = historyEntryFor({ ...base, item: failing, outcome: "failed", error: "új hiba" });
    expect(e.error).toBe("új hiba");
    const e2 = historyEntryFor({ ...base, item: failing, outcome: "failed" });
    expect(e2.error).toBe("régi hiba");
  });
});

describe("serialize + parse roundtrip", () => {
  it("roundtrips entries through JSONL", () => {
    const a = historyEntryFor({ ...base, item, outcome: "completed" });
    const b = historyEntryFor({ ...base, item, outcome: "failed", error: "403" });
    const text = [a, b].map(serializeHistoryEntry).join("\n");
    expect(parseHistoryJsonl(text)).toEqual([a, b]);
  });

  it("keeps a title with newline on a single JSONL line", () => {
    const tricky = historyEntryFor({
      ...base,
      item: { ...item, title: "sor1\nsor2" },
      outcome: "completed",
    });
    expect(serializeHistoryEntry(tricky)).not.toContain("\n");
    expect(parseHistoryJsonl(serializeHistoryEntry(tricky))[0]?.title).toBe("sor1\nsor2");
  });
});

describe("parseHistoryJsonl tolerance", () => {
  const valid = serializeHistoryEntry(historyEntryFor({ ...base, item, outcome: "cancelled" }));

  it("returns empty list for null or empty text", () => {
    expect(parseHistoryJsonl(null)).toEqual([]);
    expect(parseHistoryJsonl("")).toEqual([]);
  });

  it("skips corrupt, foreign and blank lines but keeps valid ones", () => {
    const text = ["{törött json", "", valid, JSON.stringify({ foo: 1 }), "42"].join("\n");
    const entries = parseHistoryJsonl(text);
    expect(entries).toHaveLength(1);
    expect(entries[0]?.outcome).toBe("cancelled");
  });

  it("rejects entries with unknown outcome", () => {
    const bogus: HistoryEntry = JSON.parse(valid);
    const text = serializeHistoryEntry({ ...bogus, outcome: "exploded" as HistoryEntry["outcome"] });
    expect(parseHistoryJsonl(text)).toEqual([]);
  });
});
