import { describe, expect, it } from "vitest";
import { filenamePreview } from "./preview";
import { DEFAULT_PROFILE_SETTINGS } from "../config/defaults";
import type { ProfileSettings } from "../domain/profile";

function s(patch: Partial<ProfileSettings>): ProfileSettings {
  return { ...DEFAULT_PROFILE_SETTINGS, ...patch };
}

describe("filenamePreview", () => {
  it("sorszám + cím MP3", () => {
    expect(filenamePreview(s({ filenameStyle: "index-title", audioFormat: "mp3" }))).toBe(
      "001 - Példa cím.mp3",
    );
  });

  it("csak cím, számozás nélkül", () => {
    expect(filenamePreview(s({ filenameStyle: "title", numbering: false }))).toBe("Példa cím.mp3");
  });

  it("előadó és cím", () => {
    expect(filenamePreview(s({ filenameStyle: "artist-title", numbering: false }))).toBe(
      "Előadó - Példa cím.mp3",
    );
  });

  it("videó kiterjesztés mp4", () => {
    expect(filenamePreview(s({ contentType: "video", filenameStyle: "title", numbering: false }))).toBe(
      "Példa cím.mp4",
    );
  });

  it("kezdő sorszám és szélesség", () => {
    expect(
      filenamePreview(s({ filenameStyle: "index-title", numberingStart: 7, numberingWidth: 4 })),
    ).toBe("0007 - Példa cím.mp3");
  });
});
