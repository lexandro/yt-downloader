import { describe, expect, it } from "vitest";
import { parseConfig } from "./parse";
import { serializeConfig } from "./serialize";
import { normalizeConfig } from "./normalize";
import { emptyConfig } from "./defaults";
import { BUILTIN_PROFILES } from "./defaults";
import type { AppConfig } from "./types";

function sampleConfig(): AppConfig {
  const cfg = emptyConfig();
  cfg.global.defaultTargetFolder = "D:\\Letoltesek";
  cfg.libraries = [
    {
      id: "lib-jazz",
      name: "Jazz válogatás",
      icon: "music",
      sourceType: "url-list",
      targetFolder: "D:\\Zene\\Jazz",
      profileId: "music-collection",
      overrides: { audioFormat: "mp3" },
    },
    {
      id: "lib-oktato",
      name: "Oktatósorozat",
      icon: "graduation-cap",
      sourceType: "playlist",
      playlistUrl: "https://youtube.com/playlist?list=PLx",
      targetFolder: "D:\\Videók",
      profileId: "mp4-compat",
      overrides: {},
    },
  ];
  cfg.libraryOrder = ["lib-jazz", "lib-oktato"];
  return cfg;
}

describe("serialize + parse round-trip", () => {
  it("a config változatlanul visszaolvasható", () => {
    const cfg = sampleConfig();
    const result = parseConfig(serializeConfig(cfg));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.config).toEqual(cfg);
  });

  it("megőrzi a playlist URL-t és elhagyja az URL-listás könyvtárnál", () => {
    const cfg = sampleConfig();
    const toml = serializeConfig(cfg);
    expect(toml).toContain("playlistUrl");
    const result = parseConfig(toml);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.config.libraries[0].playlistUrl).toBeUndefined();
      expect(result.config.libraries[1].playlistUrl).toBe("https://youtube.com/playlist?list=PLx");
    }
  });
});

describe("parseConfig — hibatűrés", () => {
  it("szintaktikai hibát értelmezhető üzenettel jelez", () => {
    const result = parseConfig("global = [nem lezárt");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.length).toBeGreaterThan(0);
  });

  it("hiányzó mezőket alapértelmezéssel tölt", () => {
    const result = parseConfig('schemaVersion = 1\n[global]\ntheme = "dark"');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.config.global.theme).toBe("dark");
      expect(result.config.global.concurrentDownloads).toBe(1); // default
      expect(result.config.global.maxPerLibraryDownloads).toBe(0); // default: nincs külön korlát
      expect(result.config.global.autoRetryFailed).toBe(0); // default: nincs auto-retry
      expect(result.config.profiles.length).toBe(BUILTIN_PROFILES.length); // builtins pótolva
    }
  });

  it("ismeretlen extra mezőt tolerál (nem dob)", () => {
    const result = parseConfig('schemaVersion = 1\nujMezo = "valami"\n[global]\nextra = 5');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.config.global.concurrentDownloads).toBe(1);
  });

  it("érvénytelen enum-értéket alapértelmezésre esik vissza", () => {
    const result = parseConfig('schemaVersion = 1\n[global]\ntheme = "neon"');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.config.global.theme).toBe("system");
  });
});

describe("normalizeConfig — rekonciliálás", () => {
  it("id nélküli könyvtárt eldob", () => {
    const cfg = normalizeConfig({ libraries: [{ name: "névtelen" }, { id: "ok", name: "Jó" }] });
    expect(cfg.libraries.map((l) => l.id)).toEqual(["ok"]);
  });

  it("a sorrendből kiszűri a nem létező id-t és a kimaradtat a végére teszi", () => {
    const cfg = normalizeConfig({
      libraries: [{ id: "a" }, { id: "b" }],
      libraryOrder: ["b", "nincs-ilyen"],
    });
    expect(cfg.libraryOrder).toEqual(["b", "a"]);
  });

  it("az override csak a jelen lévő kulcsokat tartalmazza", () => {
    const cfg = normalizeConfig({
      libraries: [{ id: "a", overrides: { audioFormat: "opus", ismeretlen: 1 } }],
    });
    expect(cfg.libraries[0].overrides).toEqual({ audioFormat: "opus" });
  });

  it("az override érvénytelen szám-értékét (kiürített input → null) alapértelmezésre kényszeríti", () => {
    // A UI kiürített type=number inputja null-t ad; ez sose kerülhet a TOML-be (dobna).
    const cfg = normalizeConfig({
      libraries: [{ id: "a", overrides: { retries: null, numberingStart: null } }],
    });
    expect(cfg.libraries[0].overrides.retries).toBe(10);
    expect(cfg.libraries[0].overrides.numberingStart).toBe(1);
  });
});
