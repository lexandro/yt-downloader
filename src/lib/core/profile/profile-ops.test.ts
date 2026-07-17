import { describe, expect, it } from "vitest";
import {
  createProfile,
  duplicateProfile,
  renameProfile,
  updateProfileSettings,
  deleteProfile,
  setDefaultProfile,
  profileInUseCount,
} from "./profile-ops";
import { emptyConfig, DEFAULT_PROFILE_SETTINGS } from "../config/defaults";
import type { AppConfig } from "../config/types";

function withLibrary(profileId: string): AppConfig {
  const cfg = emptyConfig();
  cfg.libraries = [
    {
      id: "lib-a",
      name: "A",
      icon: "music",
      sourceType: "url-list",
      targetFolder: "D:\\x",
      profileId,
      overrides: {},
    },
  ];
  cfg.libraryOrder = ["lib-a"];
  return cfg;
}

describe("createProfile", () => {
  it("egyedi, nem beépített profilt ad hozzá alapértelmezett beállításokkal", () => {
    const { config, profile } = createProfile(emptyConfig(), "Saját", "ab12");
    expect(profile.builtin).toBe(false);
    expect(profile.id).toBe("sajat-ab12");
    expect(profile.settings).toEqual(DEFAULT_PROFILE_SETTINGS);
    expect(config.profiles.at(-1)?.id).toBe("sajat-ab12");
  });
});

describe("duplicateProfile", () => {
  it("beépítettet is másolhat egyedivé, közvetlenül utána", () => {
    const cfg = emptyConfig();
    const res = duplicateProfile(cfg, "music-collection", "cd34");
    expect(res).not.toBeNull();
    if (!res) return;
    expect(res.profile.builtin).toBe(false);
    expect(res.profile.name).toBe("Zenei gyűjtemény (másolat)");
    const idx = res.config.profiles.findIndex((p) => p.id === "music-collection");
    expect(res.config.profiles[idx + 1].id).toBe(res.profile.id);
  });

  it("nem létező forrásra null", () => {
    expect(duplicateProfile(emptyConfig(), "nincs", "x")).toBeNull();
  });
});

describe("renameProfile / updateProfileSettings — beépített védelem", () => {
  it("beépített profilt nem nevez át", () => {
    const cfg = renameProfile(emptyConfig(), "music-collection", "Más név");
    expect(cfg.profiles.find((p) => p.id === "music-collection")?.name).toBe("Zenei gyűjtemény");
  });

  it("egyedi profilt átnevez", () => {
    const { config } = createProfile(emptyConfig(), "Saját", "ab12");
    const renamed = renameProfile(config, "sajat-ab12", "Új név");
    expect(renamed.profiles.find((p) => p.id === "sajat-ab12")?.name).toBe("Új név");
  });

  it("beépített profil beállításai nem módosulnak", () => {
    const changed = { ...DEFAULT_PROFILE_SETTINGS, audioFormat: "opus" as const };
    const cfg = updateProfileSettings(emptyConfig(), "music-collection", changed);
    expect(cfg.profiles.find((p) => p.id === "music-collection")?.settings.audioFormat).toBe("mp3");
  });
});

describe("deleteProfile", () => {
  it("beépített profilt nem töröl", () => {
    const res = deleteProfile(emptyConfig(), "music-collection");
    expect(res).toEqual({ ok: false, reason: "builtin" });
  });

  it("használatban lévő egyedi profilt nem töröl", () => {
    const { config } = createProfile(withLibrary("sajat-ab12"), "Saját", "ab12");
    const res = deleteProfile(config, "sajat-ab12");
    expect(res).toEqual({ ok: false, reason: "in-use", count: 1 });
  });

  it("nem használt egyedi profilt töröl", () => {
    const { config } = createProfile(emptyConfig(), "Saját", "ab12");
    const res = deleteProfile(config, "sajat-ab12");
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.config.profiles.some((p) => p.id === "sajat-ab12")).toBe(false);
  });

  it("az alapértelmezett profil törlésekor visszaáll az elsőre", () => {
    const { config } = createProfile(emptyConfig(), "Saját", "ab12");
    const asDefault = setDefaultProfile(config, "sajat-ab12");
    const res = deleteProfile(asDefault, "sajat-ab12");
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.config.global.defaultProfileId).toBe(res.config.profiles[0].id);
  });
});

describe("setDefaultProfile / profileInUseCount", () => {
  it("létező profilt állít alapértelmezetté", () => {
    const cfg = setDefaultProfile(emptyConfig(), "best-video");
    expect(cfg.global.defaultProfileId).toBe("best-video");
  });

  it("nem létező profilt figyelmen kívül hagy", () => {
    const cfg = setDefaultProfile(emptyConfig(), "nincs");
    expect(cfg.global.defaultProfileId).toBe("music-collection");
  });

  it("megszámolja a profilt használó könyvtárakat", () => {
    expect(profileInUseCount(withLibrary("music-collection"), "music-collection")).toBe(1);
    expect(profileInUseCount(withLibrary("music-collection"), "best-video")).toBe(0);
  });
});
