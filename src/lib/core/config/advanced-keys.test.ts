import { describe, expect, it } from "vitest";
import { hasAdvancedSettings, ADVANCED_KEYS } from "./advanced-keys";
import { DEFAULT_PROFILE_SETTINGS } from "./defaults";

describe("hasAdvancedSettings", () => {
  it("alapértelmezett beállításnál hamis", () => {
    expect(hasAdvancedSettings(DEFAULT_PROFILE_SETTINGS)).toBe(false);
  });

  it("eltérő skalár haladó mezőnél igaz", () => {
    expect(hasAdvancedSettings({ ...DEFAULT_PROFILE_SETTINGS, proxy: "http://x" })).toBe(true);
    expect(hasAdvancedSettings({ ...DEFAULT_PROFILE_SETTINGS, retries: 3 })).toBe(true);
  });

  it("eltérő extraArgs tömbnél igaz, azonosnál hamis", () => {
    expect(hasAdvancedSettings({ ...DEFAULT_PROFILE_SETTINGS, extraArgs: ["--x"] })).toBe(true);
    expect(hasAdvancedSettings({ ...DEFAULT_PROFILE_SETTINGS, extraArgs: [] })).toBe(false);
  });

  it("nem-haladó mező változása nem számít haladónak", () => {
    expect(hasAdvancedSettings({ ...DEFAULT_PROFILE_SETTINGS, audioFormat: "opus" })).toBe(false);
  });

  it("minden haladó kulcs valódi ProfileSettings-mező", () => {
    for (const k of ADVANCED_KEYS) {
      expect(k in DEFAULT_PROFILE_SETTINGS).toBe(true);
    }
  });
});
