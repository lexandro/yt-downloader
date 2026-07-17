import { describe, expect, it } from "vitest";
import { emptyConfig } from "../config/defaults";
import type { LibraryConfig } from "../domain/library";
import { buildDiagnosticsReport } from "./report";
import { redactConfig, REDACTED } from "./redact";

function libWith(overrides: LibraryConfig["overrides"]): LibraryConfig {
  return {
    id: "lib-a",
    name: "A",
    icon: "music",
    sourceType: "url-list",
    targetFolder: "C:\\Zene",
    profileId: "music-collection",
    overrides,
  };
}

describe("redactConfig", () => {
  it("redacts proxy, cookie file and raw args in profiles and overrides", () => {
    const cfg = emptyConfig();
    cfg.profiles[0].settings.proxy = "http://user:secret@proxy:8080";
    cfg.profiles[0].settings.cookieFile = "C:\\Users\\john\\cookies.txt";
    cfg.profiles[0].settings.extraArgs = ["--password", "hunter2"];
    cfg.profiles[0].settings.ffmpegArgs = "-metadata comment=secret";
    cfg.libraries = [libWith({ proxy: "socks5://x", extraArgs: ["--username", "u"] })];

    const out = redactConfig(cfg);
    expect(out.profiles[0].settings.proxy).toBe(REDACTED);
    expect(out.profiles[0].settings.cookieFile).toBe(REDACTED);
    expect(out.profiles[0].settings.extraArgs).toEqual([REDACTED]);
    expect(out.profiles[0].settings.ffmpegArgs).toBe(REDACTED);
    expect(out.libraries[0].overrides.proxy).toBe(REDACTED);
    expect(out.libraries[0].overrides.extraArgs).toEqual([REDACTED]);
    expect(JSON.stringify(out)).not.toContain("hunter2");
    expect(JSON.stringify(out)).not.toContain("secret");
  });

  it("leaves empty/absent sensitive fields and the input untouched", () => {
    const cfg = emptyConfig();
    const out = redactConfig(cfg);
    expect(out.profiles[0].settings.proxy).toBe("");
    expect(out.profiles[0].settings.extraArgs).toEqual([]);
    // az eredeti objektum nem módosul
    cfg.profiles[0].settings.proxy = "http://p";
    expect(redactConfig(cfg).profiles[0].settings.proxy).toBe(REDACTED);
    expect(cfg.profiles[0].settings.proxy).toBe("http://p");
  });
});

describe("buildDiagnosticsReport", () => {
  const base = {
    appVersion: "0.1.0",
    generatedAt: "2026-07-17T10:00:00.000Z",
    global: emptyConfig().global,
    libraryCount: 2,
    profileCount: 5,
  };

  it("renders tool status, storage and settings", () => {
    const text = buildDiagnosticsReport({
      ...base,
      storage: { mode: "portable", dataDir: "D:\\apps\\ytdl\\data", writable: true },
      environment: {
        dataDirWritable: true,
        tools: [
          {
            kind: "yt-dlp",
            required: true,
            found: true,
            mode: "direct",
            path: "C:\\tools\\yt-dlp.exe",
            version: "2026.07.01",
            source: "path",
          },
          {
            kind: "deno",
            required: false,
            found: false,
            mode: "missing",
            path: "",
            version: null,
            source: "",
          },
        ],
      },
    });
    expect(text).toContain("app-verzió: 0.1.0");
    expect(text).toContain("mód: portable");
    expect(text).toContain("yt-dlp: OK (2026.07.01)");
    expect(text).toContain("deno (opcionális): HIÁNYZIK");
    expect(text).toContain("könyvtárak: 2 · profilok: 5");
  });

  it("handles missing storage and environment gracefully", () => {
    const text = buildDiagnosticsReport({ ...base, storage: null, environment: null });
    expect(text).toContain("(nem elérhető)");
    expect(text).toContain("(nem futott környezetellenőrzés)");
  });
});
