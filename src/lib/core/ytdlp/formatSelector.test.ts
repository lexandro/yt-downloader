import { describe, expect, it } from "vitest";
import { formatArgs } from "./formatSelector";
import { DEFAULT_PROFILE_SETTINGS } from "../config/defaults";
import type { ProfileSettings } from "../domain/profile";

function s(patch: Partial<ProfileSettings>): ProfileSettings {
  return { ...DEFAULT_PROFILE_SETTINGS, ...patch };
}

describe("formatArgs — hang", () => {
  it("MP3 legjobb minőség: extract + audio-format + quality 0", () => {
    expect(formatArgs(s({ contentType: "audio", audioFormat: "mp3", audioQuality: "best" }))).toEqual([
      "-f",
      "bestaudio/best",
      "-x",
      "--audio-format",
      "mp3",
      "--audio-quality",
      "0",
    ]);
  });

  it("eredeti hangformátum: nincs --audio-format", () => {
    const args = formatArgs(s({ contentType: "audio", audioFormat: "original" }));
    expect(args).not.toContain("--audio-format");
    expect(args).toContain("-x");
  });
});

describe("formatArgs — videó", () => {
  it("felbontáskorlát: height<= szűrő", () => {
    expect(formatArgs(s({ contentType: "video", videoQuality: "1080" }))).toEqual([
      "-f",
      "bv*[height<=1080]+ba/b[height<=1080]",
    ]);
  });

  it("kompatibilis MP4: mp4 preferencia + merge mp4", () => {
    const args = formatArgs(s({ contentType: "video", videoQuality: "mp4-compat" }));
    expect(args).toContain("--merge-output-format");
    expect(args).toContain("mp4");
  });

  it("legjobb videó: bv*+ba/b", () => {
    expect(formatArgs(s({ contentType: "video", videoQuality: "best" }))).toEqual(["-f", "bv*+ba/b"]);
  });
});
