import { describe, expect, it } from "vitest";
import { DEFAULT_PROFILE_SETTINGS } from "../config/defaults";
import type { FormatOverride } from "../domain/media";
import { applyFormatOverride } from "./formatOverride";
import { formatArgs } from "./formatSelector";

const override: FormatOverride = {
  contentType: "video",
  audioFormat: "mp3",
  audioQuality: "best",
  videoQuality: "720",
};

describe("applyFormatOverride", () => {
  it("projects the chosen preset onto the settings", () => {
    const out = applyFormatOverride(DEFAULT_PROFILE_SETTINGS, override);
    expect(out.contentType).toBe("video");
    expect(out.videoQuality).toBe("720");
  });

  it("neutralizes the exact -f selector and the custom bitrate", () => {
    const advanced = {
      ...DEFAULT_PROFILE_SETTINGS,
      formatSelector: "bestaudio[ext=webm]",
      customAudioBitrate: "320K",
    };
    const out = applyFormatOverride(advanced, override);
    expect(out.formatSelector).toBe("");
    expect(out.customAudioBitrate).toBe("");
    // a preset ténylegesen érvényesül az argumentumokban
    expect(formatArgs(out)).toContain("-f");
    expect(formatArgs(out).join(" ")).toContain("height<=720");
  });

  it("leaves unrelated settings untouched", () => {
    const out = applyFormatOverride(DEFAULT_PROFILE_SETTINGS, override);
    expect(out.embedMetadata).toBe(DEFAULT_PROFILE_SETTINGS.embedMetadata);
    expect(out.filenameStyle).toBe(DEFAULT_PROFILE_SETTINGS.filenameStyle);
    expect(out.extraArgs).toEqual(DEFAULT_PROFILE_SETTINGS.extraArgs);
  });
});
