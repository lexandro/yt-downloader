import { describe, expect, it } from "vitest";
import { nameTemplate } from "./outputTemplate";
import { DEFAULT_PROFILE_SETTINGS } from "../config/defaults";
import type { ProfileSettings } from "../domain/profile";

function s(patch: Partial<ProfileSettings>): ProfileSettings {
  return { ...DEFAULT_PROFILE_SETTINGS, ...patch };
}

describe("nameTemplate", () => {
  it("csak cím", () => {
    expect(nameTemplate(s({ filenameStyle: "title", numbering: false }), "url-list")).toBe(
      "%(title)s.%(ext)s",
    );
  });

  it("sorszám + cím URL-listánál autonumber, 3 jegy", () => {
    expect(nameTemplate(s({ filenameStyle: "index-title", numberingWidth: 3 }), "url-list")).toBe(
      "%(autonumber)03d - %(title)s.%(ext)s",
    );
  });

  it("playlist-title stílus autonumber-t használ (egyedi letöltés)", () => {
    expect(nameTemplate(s({ filenameStyle: "playlist-title", numberingWidth: 4 }), "playlist")).toBe(
      "%(autonumber)04d - %(title)s.%(ext)s",
    );
  });

  it("sorszámozás bekapcsolva a csak-cím stílust is számozza", () => {
    expect(nameTemplate(s({ filenameStyle: "title", numbering: true, numberingWidth: 3 }), "url-list")).toBe(
      "%(autonumber)03d - %(title)s.%(ext)s",
    );
  });

  it("egyedi sablon kiterjesztéssel változatlan marad", () => {
    expect(
      nameTemplate(s({ filenameStyle: "custom", filenameTemplate: "%(id)s.%(ext)s" }), "url-list"),
    ).toBe("%(id)s.%(ext)s");
  });

  it("egyedi sablon kiterjesztés nélkül kap .%(ext)s-t", () => {
    expect(nameTemplate(s({ filenameStyle: "custom", filenameTemplate: "%(id)s" }), "url-list")).toBe(
      "%(id)s.%(ext)s",
    );
  });
});
