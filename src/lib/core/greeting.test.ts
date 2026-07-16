import { describe, expect, it } from "vitest";
import { greeting } from "./greeting";

describe("greeting", () => {
  it("greets with the app name", () => {
    expect(greeting("yt-downloader")).toBe("Hello, yt-downloader!");
  });

  it("trims surrounding whitespace", () => {
    expect(greeting("  yt-downloader  ")).toBe("Hello, yt-downloader!");
  });

  it("falls back to a bare greeting when the name is empty", () => {
    expect(greeting("")).toBe("Hello!");
    expect(greeting("   ")).toBe("Hello!");
  });
});
