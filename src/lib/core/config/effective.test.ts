import { describe, expect, it } from "vitest";
import { effectiveSettings } from "./effective";
import { emptyConfig } from "./defaults";
import type { LibraryConfig } from "../domain/library";

function lib(patch: Partial<LibraryConfig>): LibraryConfig {
  return {
    id: "x",
    name: "X",
    icon: "music",
    sourceType: "url-list",
    targetFolder: "D:\\X",
    profileId: "music-collection",
    overrides: {},
    ...patch,
  };
}

describe("effectiveSettings", () => {
  it("a profil beállításait adja override nélkül", () => {
    const s = effectiveSettings(emptyConfig(), lib({ profileId: "music-collection" }));
    expect(s.contentType).toBe("audio");
    expect(s.audioFormat).toBe("mp3");
  });

  it("az override felülírja a profilt", () => {
    const s = effectiveSettings(emptyConfig(), lib({ overrides: { audioFormat: "opus" } }));
    expect(s.audioFormat).toBe("opus");
  });

  it("ismeretlen profilnál az alapértelmezésre esik vissza", () => {
    const s = effectiveSettings(emptyConfig(), lib({ profileId: "nincs-ilyen" }));
    expect(s.contentType).toBe("audio");
  });
});
