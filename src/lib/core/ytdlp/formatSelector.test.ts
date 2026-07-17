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

describe("formatArgs — haladó (7/2)", () => {
  it("pontos formátumválasztó felülírja a preset -f értékét (videó)", () => {
    const args = formatArgs(s({ contentType: "video", videoQuality: "1080", formatSelector: "137+140" }));
    expect(args[args.indexOf("-f") + 1]).toBe("137+140");
  });

  it("pontos formátumválasztó a hang -f értékét is felülírja, extract megmarad", () => {
    const args = formatArgs(s({ contentType: "audio", formatSelector: "251" }));
    expect(args[args.indexOf("-f") + 1]).toBe("251");
    expect(args).toContain("-x");
  });

  it("egyedi bitráta felülírja a minőségi presetet", () => {
    const args = formatArgs(s({ contentType: "audio", audioQuality: "best", customAudioBitrate: "192K" }));
    expect(args[args.indexOf("--audio-quality") + 1]).toBe("192K");
  });

  it("érvénytelen bitráta esetén a preset marad", () => {
    const args = formatArgs(s({ contentType: "audio", audioQuality: "best", customAudioBitrate: "sok" }));
    expect(args[args.indexOf("--audio-quality") + 1]).toBe("0");
  });

  it("kodekpreferencia -S sorbarendezést ad (av1 → av01)", () => {
    const args = formatArgs(s({ contentType: "video", videoCodec: "av1" }));
    expect(args[args.indexOf("-S") + 1]).toBe("vcodec:av01");
  });

  it("konténer felülírja a preset egyesítési formátumát", () => {
    const args = formatArgs(s({ contentType: "video", videoQuality: "mp4-compat", container: "mkv" }));
    expect(args[args.indexOf("--merge-output-format") + 1]).toBe("mkv");
  });

  it("konténer=auto, best videó → nincs merge-output-format", () => {
    const args = formatArgs(s({ contentType: "video", videoQuality: "best" }));
    expect(args).not.toContain("--merge-output-format");
  });

  it("konténer explicit beállítja az egyesítést best videónál is", () => {
    const args = formatArgs(s({ contentType: "video", videoQuality: "best", container: "webm" }));
    expect(args[args.indexOf("--merge-output-format") + 1]).toBe("webm");
  });
});
