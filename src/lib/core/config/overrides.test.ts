import { describe, expect, it } from "vitest";
import { diffSettings } from "./overrides";
import { DEFAULT_PROFILE_SETTINGS } from "./defaults";

describe("diffSettings", () => {
  it("azonos beállításnál üres override", () => {
    expect(diffSettings(DEFAULT_PROFILE_SETTINGS, DEFAULT_PROFILE_SETTINGS)).toEqual({});
  });

  it("csak az eltérő mezőket tartalmazza", () => {
    const edited = { ...DEFAULT_PROFILE_SETTINGS, audioFormat: "opus" as const, numberingStart: 5 };
    expect(diffSettings(edited, DEFAULT_PROFILE_SETTINGS)).toEqual({
      audioFormat: "opus",
      numberingStart: 5,
    });
  });

  it("azonos tartalmú extraArgs tömb NEM override (érték szerinti összehasonlítás)", () => {
    const base = { ...DEFAULT_PROFILE_SETTINGS, extraArgs: ["--geo-bypass"] };
    const edited = { ...DEFAULT_PROFILE_SETTINGS, extraArgs: ["--geo-bypass"] };
    expect(diffSettings(edited, base)).toEqual({});
  });

  it("eltérő extraArgs tömb override-ként megjelenik", () => {
    const edited = { ...DEFAULT_PROFILE_SETTINGS, extraArgs: ["--geo-bypass"] };
    expect(diffSettings(edited, DEFAULT_PROFILE_SETTINGS)).toEqual({
      extraArgs: ["--geo-bypass"],
    });
  });
});
