import { describe, expect, it } from "vitest";
import { applyProgressEvent, retryFailed, enqueueAll, summarize, failurePatch } from "./queue";
import type { MediaItem, DownloadState } from "../domain/media";

function item(order: number, state: DownloadState): MediaItem {
  return { order, title: `t${order}`, url: `u${order}`, state };
}

describe("applyProgressEvent", () => {
  it("progress → letöltés állapot + százalék/sebesség", () => {
    const r = applyProgressEvent(item(1, "queued"), {
      kind: "progress",
      percent: 55,
      speed: "2MiB/s",
      eta: "00:10",
    });
    expect(r.state).toBe("downloading");
    expect(r.progress).toBe(55);
    expect(r.speed).toBe("2MiB/s");
  });

  it("fázis → utófeldolgozási állapot", () => {
    expect(applyProgressEvent(item(1, "downloading"), { kind: "phase", state: "writingMetadata" }).state).toBe(
      "writingMetadata",
    );
  });

  it("skipped és error", () => {
    expect(applyProgressEvent(item(1, "downloading"), { kind: "skipped" }).state).toBe("skipped");
    const err = applyProgressEvent(item(1, "downloading"), { kind: "error", message: "boom" });
    expect(err.state).toBe("failed");
    expect(err.error).toBe("boom");
  });
});

describe("retryFailed / enqueueAll", () => {
  it("a sikerteleneket visszateszi a sorba", () => {
    const items = [item(1, "failed"), item(2, "completed")];
    expect(retryFailed(items).map((i) => i.state)).toEqual(["queued", "completed"]);
  });

  it("enqueueAll a nem-kész tételeket sorba állítja, a készeket békén hagyja", () => {
    const items = [item(1, "pending"), item(2, "completed"), item(3, "failed")];
    expect(enqueueAll(items).map((i) => i.state)).toEqual(["queued", "completed", "queued"]);
  });

  it("retryFailed nullázza az attempts számlálót (friss próbálkozás)", () => {
    const it = { ...item(1, "failed"), attempts: 3 };
    expect(retryFailed([it])[0].attempts).toBeUndefined();
  });
});

describe("failurePatch (auto-retry policy)", () => {
  it("limiten belül visszateszi a sorba, növelt attempts-szel", () => {
    const patch = failurePatch(item(1, "downloading"), 2, "boom");
    expect(patch).toEqual({ state: "queued", attempts: 1, error: undefined, progress: undefined });
  });

  it("a limit elérésekor véglegesen failed", () => {
    const it = { ...item(1, "downloading"), attempts: 2 };
    const patch = failurePatch(it, 2, "boom");
    expect(patch).toEqual({ state: "failed", attempts: 3, error: "boom" });
  });

  it("limit 0 → azonnal failed (nincs auto-retry)", () => {
    expect(failurePatch(item(1, "downloading"), 0, "boom").state).toBe("failed");
  });
});

describe("summarize", () => {
  it("állapotonként számol", () => {
    const items = [
      item(1, "downloading"),
      item(2, "queued"),
      item(3, "completed"),
      item(4, "skipped"),
      item(5, "failed"),
    ];
    expect(summarize(items)).toEqual({ active: 1, queued: 1, completed: 2, failed: 1, missing: 0 });
  });
});

describe("applyProgressEvent — destination", () => {
  it("a kimeneti út beállítja a fájlnevet és az outputPath-t", () => {
    const r = applyProgressEvent(item(1, "postProcessing"), {
      kind: "destination",
      path: "D:\\Zene\\001 - Cim.mp3",
    });
    expect(r.outputPath).toBe("D:\\Zene\\001 - Cim.mp3");
    expect(r.filename).toBe("001 - Cim.mp3");
  });
});

describe("enqueueAll — fájl-létezés alapú", () => {
  it("a hiányzó fájlt sorba állítja", () => {
    const [m] = enqueueAll([item(1, "missing")]);
    expect(m.state).toBe("queued");
  });

  it("az igazolt-meglévő fájlú kihagyottat békén hagyja, a fájl nélkülit sorba állítja", () => {
    const withFile: MediaItem = { ...item(1, "skipped"), outputPath: "D:\\a.mp3" };
    const noFile = item(2, "skipped");
    const [a, b] = enqueueAll([withFile, noFile]);
    expect(a.state).toBe("skipped");
    expect(b.state).toBe("queued");
  });

  it("a készet (completed) nem állítja sorba", () => {
    expect(enqueueAll([item(1, "completed")])[0].state).toBe("completed");
  });
});
