import { describe, expect, it } from "vitest";
import { parseProgressLine } from "./parseProgress";

describe("parseProgressLine", () => {
  it("gépi progress-sort értelmez", () => {
    const e = parseProgressLine("[dlprog]  42.3%|1.20MiB/s|00:12");
    expect(e).toEqual({ kind: "progress", percent: 42.3, speed: "1.20MiB/s", eta: "00:12" });
  });

  it("az Unknown sebességet/etát üresre teszi", () => {
    const e = parseProgressLine("[dlprog] 100%|Unknown|Unknown");
    expect(e).toEqual({ kind: "progress", percent: 100, speed: "", eta: "" });
  });

  it("archívum-kihagyást ismer fel", () => {
    expect(parseProgressLine("[download] abc has already been recorded in the archive")).toEqual({
      kind: "skipped",
    });
  });

  it("utófeldolgozási fázist ismer fel", () => {
    expect(parseProgressLine("[ExtractAudio] Destination: x.mp3")).toEqual({
      kind: "phase",
      state: "postProcessing",
    });
    expect(parseProgressLine("[Metadata] Adding metadata to x.mp3")).toEqual({
      kind: "phase",
      state: "writingMetadata",
    });
  });

  it("hibát értelmez", () => {
    expect(parseProgressLine("ERROR: Video unavailable")).toEqual({
      kind: "error",
      message: "Video unavailable",
    });
  });

  it("közömbös sorra null", () => {
    expect(parseProgressLine("[youtube] Extracting URL")).toBeNull();
  });
});
