import { describe, expect, it } from "vitest";
import { BUILTIN_PROFILES } from "../config/defaults";
import { parseProfileImport, serializeProfileExport } from "./transfer";

const profile = BUILTIN_PROFILES[0];

describe("profile export/import roundtrip", () => {
  it("roundtrips name and settings; id/builtin are not exported", () => {
    const text = serializeProfileExport(profile);
    expect(text).not.toContain('"id"');
    expect(text).not.toContain('"builtin"');
    const res = parseProfileImport(text);
    expect(res).toEqual({ ok: true, name: profile.name, settings: profile.settings });
  });

  it("normalizes unknown and missing fields on import", () => {
    const text = JSON.stringify({
      kind: "yt-downloader-profile",
      name: "Részleges",
      settings: { contentType: "video", nemLetezo: 42, audioQuality: "hibás-érték" },
    });
    const res = parseProfileImport(text);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.settings.contentType).toBe("video");
      expect(res.settings.audioQuality).toBe("best"); // érvénytelen érték → alapértelmezés
      expect("nemLetezo" in res.settings).toBe(false);
    }
  });

  it("rejects invalid JSON and foreign files", () => {
    expect(parseProfileImport("{törött").ok).toBe(false);
    expect(parseProfileImport(JSON.stringify({ name: "x" })).ok).toBe(false);
  });
});
