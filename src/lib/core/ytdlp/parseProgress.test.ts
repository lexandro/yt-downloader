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

  it("archívum-kihagyást ismer fel (fájlnév nélkül)", () => {
    expect(parseProgressLine("[download] abc has already been recorded in the archive")).toEqual({
      kind: "skipped",
    });
  });

  it("fájl-létezés kihagyást ismer fel a fájlnévvel", () => {
    expect(
      parseProgressLine("[download] D:\\Zene\\001 - Cim.mp3 has already been downloaded"),
    ).toEqual({ kind: "skipped", path: "D:\\Zene\\001 - Cim.mp3" });
  });

  it("utófeldolgozási fázist ismer fel (kimeneti úttal együtt)", () => {
    expect(parseProgressLine("[ExtractAudio] Destination: x.mp3")).toEqual({
      kind: "phase",
      state: "postProcessing",
      path: "x.mp3",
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

  it("sima kimeneti fájl (Destination, fázis nélkül) felismerése", () => {
    expect(parseProgressLine("[download] Destination: D:\\Zene\\001 - Cim.webm")).toEqual({
      kind: "destination",
      path: "D:\\Zene\\001 - Cim.webm",
    });
  });

  it("Merger összefésülés: fázis + kimeneti fájl", () => {
    expect(parseProgressLine('[Merger] Merging formats into "D:\\Videok\\v.mp4"')).toEqual({
      kind: "phase",
      state: "postProcessing",
      path: "D:\\Videok\\v.mp4",
    });
  });

  it("közömbös sorra null", () => {
    expect(parseProgressLine("[youtube] Extracting URL")).toBeNull();
  });
});
