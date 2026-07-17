import { describe, expect, it } from "vitest";
import { advancedArgs } from "./advancedArgs";
import { DEFAULT_PROFILE_SETTINGS } from "../config/defaults";
import type { ProfileSettings } from "../domain/profile";

function s(over: Partial<ProfileSettings>): ProfileSettings {
  return { ...DEFAULT_PROFILE_SETTINGS, ...over };
}

function pairAfter(args: string[], flag: string): string {
  return args[args.indexOf(flag) + 1];
}

describe("advancedArgs", () => {
  it("alapértelmezésből csak a retry jön (default 10)", () => {
    const args = advancedArgs(s({}));
    expect(args).toEqual([
      "--retries",
      "10",
      "--fragment-retries",
      "10",
    ]);
  });

  it("retries=0 → nincs retry argumentum", () => {
    expect(advancedArgs(s({ retries: 0 }))).toEqual([]);
  });

  it("cookie böngészőből", () => {
    const args = advancedArgs(s({ cookieSource: "browser", cookieBrowser: "firefox" }));
    expect(pairAfter(args, "--cookies-from-browser")).toBe("firefox");
  });

  it("cookie fájlból", () => {
    const args = advancedArgs(s({ cookieSource: "file", cookieFile: "C:\\c.txt" }));
    expect(pairAfter(args, "--cookies")).toBe("C:\\c.txt");
  });

  it("cookieSource=browser üres böngészőnévvel → nincs cookie argumentum", () => {
    const args = advancedArgs(s({ cookieSource: "browser", cookieBrowser: "  " }));
    expect(args).not.toContain("--cookies-from-browser");
  });

  it("proxy és érvényes sebességkorlát", () => {
    const args = advancedArgs(s({ proxy: "socks5://127.0.0.1:9050", rateLimit: "2M" }));
    expect(pairAfter(args, "--proxy")).toBe("socks5://127.0.0.1:9050");
    expect(pairAfter(args, "--limit-rate")).toBe("2M");
  });

  it("érvénytelen sebességkorlát-formátumot eldob", () => {
    const args = advancedArgs(s({ rateLimit: "gyors" }));
    expect(args).not.toContain("--limit-rate");
  });

  it("SponsorBlock jelölés és kivágás", () => {
    expect(pairAfter(advancedArgs(s({ sponsorBlock: "mark" })), "--sponsorblock-mark")).toBe("all");
    expect(pairAfter(advancedArgs(s({ sponsorBlock: "remove" })), "--sponsorblock-remove")).toBe(
      "default",
    );
  });

  it("feliratok nyelvvel és beágyazással", () => {
    const args = advancedArgs(
      s({ writeSubtitles: true, subtitleLangs: "hu,en", embedSubtitles: true }),
    );
    expect(args).toContain("--write-subs");
    expect(args).toContain("--write-auto-subs");
    expect(pairAfter(args, "--sub-langs")).toBe("hu,en");
    expect(args).toContain("--embed-subs");
  });

  it("writeSubtitles kikapcsolva → nincs felirat-argumentum", () => {
    const args = advancedArgs(s({ writeSubtitles: false, embedSubtitles: true }));
    expect(args).not.toContain("--write-subs");
    expect(args).not.toContain("--embed-subs");
  });

  it("FFmpeg argumentumok egy stringként, ffmpeg: prefixszel", () => {
    const args = advancedArgs(s({ ffmpegArgs: "-af loudnorm" }));
    expect(pairAfter(args, "--postprocessor-args")).toBe("ffmpeg:-af loudnorm");
  });

  it("üres FFmpeg argumentum → nincs --postprocessor-args", () => {
    expect(advancedArgs(s({ ffmpegArgs: "   " }))).not.toContain("--postprocessor-args");
  });
});
