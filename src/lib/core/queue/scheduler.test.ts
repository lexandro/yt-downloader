import { describe, expect, it } from "vitest";
import { activeCount, totalActive, selectStartable } from "./scheduler";
import type { MediaItem, DownloadState } from "../domain/media";

function item(order: number, state: DownloadState, priority?: number): MediaItem {
  return { order, title: `t${order}`, url: `u${order}`, state, priority };
}

describe("activeCount / totalActive", () => {
  it("csak a slotot foglaló állapotokat számolja", () => {
    const items = [
      item(1, "downloading"),
      item(2, "postProcessing"),
      item(3, "queued"),
      item(4, "completed"),
    ];
    expect(activeCount(items)).toBe(2);
  });

  it("totalActive az összes könyvtárra összegez", () => {
    expect(totalActive({ a: [item(1, "downloading")], b: [item(1, "resolving"), item(2, "queued")] })).toBe(2);
  });
});

describe("selectStartable", () => {
  it("a globális limitig indít", () => {
    const byLib = { a: [item(1, "queued"), item(2, "queued"), item(3, "queued")] };
    expect(selectStartable(byLib, 2, 10, ["a"])).toEqual([
      { libId: "a", order: 1 },
      { libId: "a", order: 2 },
    ]);
  });

  it("figyelembe veszi a már aktívakat a globális limitnél", () => {
    const byLib = { a: [item(1, "downloading"), item(2, "queued"), item(3, "queued")] };
    expect(selectStartable(byLib, 2, 10, ["a"])).toEqual([{ libId: "a", order: 2 }]);
  });

  it("könyvtárankénti limitet betartja, más könyvtárral tölti fel a slotot", () => {
    const byLib = {
      a: [item(1, "queued"), item(2, "queued")],
      b: [item(1, "queued")],
    };
    // globalLimit 3, perLib 1 → a-ból 1, b-ből 1 (a másodikat a perLib blokkolja)
    expect(selectStartable(byLib, 3, 1, ["a", "b"])).toEqual([
      { libId: "a", order: 1 },
      { libId: "b", order: 1 },
    ]);
  });

  it("prioritás szerint sorrendezi (nagyobb előbb), majd order szerint", () => {
    const byLib = { a: [item(1, "queued", 0), item(2, "queued", 5), item(3, "queued", 5)] };
    expect(selectStartable(byLib, 2, 10, ["a"])).toEqual([
      { libId: "a", order: 2 },
      { libId: "a", order: 3 },
    ]);
  });

  it("libOrder szerint dönti el az azonos prioritású, könyvtárközti sorrendet", () => {
    const byLib = { a: [item(5, "queued")], b: [item(1, "queued")] };
    expect(selectStartable(byLib, 1, 10, ["b", "a"])).toEqual([{ libId: "b", order: 1 }]);
  });

  it("betelt globális limitnél üres", () => {
    const byLib = { a: [item(1, "downloading"), item(2, "downloading"), item(3, "queued")] };
    expect(selectStartable(byLib, 2, 10, ["a"])).toEqual([]);
  });

  it("nincs indítható tétel → üres", () => {
    const byLib = { a: [item(1, "completed"), item(2, "failed")] };
    expect(selectStartable(byLib, 4, 4, ["a"])).toEqual([]);
  });

  it("a már aktív per-lib is beleszámít a könyvtár-limitbe", () => {
    const byLib = { a: [item(1, "downloading"), item(2, "queued")] };
    // perLib 1, van már 1 aktív → nem indít újat a-ból
    expect(selectStartable(byLib, 5, 1, ["a"])).toEqual([]);
  });
});
