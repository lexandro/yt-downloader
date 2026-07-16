import { describe, expect, it } from "vitest";
import {
  nextQueuedIndex,
  hasActive,
  applyProgressEvent,
  retryFailed,
  enqueueAll,
  summarize,
} from "./queue";
import type { MediaItem, DownloadState } from "../domain/media";

function item(order: number, state: DownloadState): MediaItem {
  return { order, title: `t${order}`, url: `u${order}`, state };
}

describe("nextQueuedIndex", () => {
  it("az első sorban álló tételt adja", () => {
    const items = [item(1, "completed"), item(2, "queued"), item(3, "pending")];
    expect(nextQueuedIndex(items)).toBe(1);
  });

  it("-1, ha nincs letölthető", () => {
    expect(nextQueuedIndex([item(1, "completed")])).toBe(-1);
  });
});

describe("hasActive", () => {
  it("igaz, ha valami tölt vagy utófeldolgozik", () => {
    expect(hasActive([item(1, "downloading")])).toBe(true);
    expect(hasActive([item(1, "queued")])).toBe(false);
  });
});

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
