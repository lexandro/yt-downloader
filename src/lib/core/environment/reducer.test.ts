import { describe, expect, it } from "vitest";
import { canStartDownloads, requiredToolsPresent, missingRequired } from "./reducer";
import type { EnvironmentReport, ToolInfo } from "./types";

function tool(kind: string, required: boolean, found: boolean): ToolInfo {
  return { kind, required, found, mode: found ? "direct" : "missing", path: "", version: null, source: "" };
}

function report(tools: ToolInfo[], writable = true): EnvironmentReport {
  return { tools, dataDirWritable: writable };
}

const ALL_OK = report([
  tool("yt-dlp", true, true),
  tool("ffmpeg", true, true),
  tool("ffprobe", true, true),
  tool("node", false, false),
]);

describe("requiredToolsPresent", () => {
  it("igaz, ha minden kötelező megvan (opcionális hiánya nem számít)", () => {
    expect(requiredToolsPresent(ALL_OK)).toBe(true);
  });

  it("hamis, ha egy kötelező hiányzik", () => {
    expect(requiredToolsPresent(report([tool("yt-dlp", true, false)]))).toBe(false);
  });
});

describe("missingRequired", () => {
  it("csak a hiányzó kötelezőket sorolja", () => {
    const r = report([tool("yt-dlp", true, false), tool("node", false, false)]);
    expect(missingRequired(r).map((t) => t.kind)).toEqual(["yt-dlp"]);
  });
});

describe("canStartDownloads", () => {
  it("csak befejezett ellenőrzés + minden kötelező + írható mappa esetén igaz", () => {
    expect(canStartDownloads({ phase: "done", report: ALL_OK })).toBe(true);
  });

  it("ellenőrzés közben hamis", () => {
    expect(canStartDownloads({ phase: "checking", report: null })).toBe(false);
  });

  it("nem írható adatkönyvtárnál hamis", () => {
    expect(canStartDownloads({ phase: "done", report: report(ALL_OK.tools, false) })).toBe(false);
  });

  it("hiányzó kötelező eszköznél hamis", () => {
    const r = report([tool("yt-dlp", true, false), tool("ffmpeg", true, true)]);
    expect(canStartDownloads({ phase: "done", report: r })).toBe(false);
  });
});
