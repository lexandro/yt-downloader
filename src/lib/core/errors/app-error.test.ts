import { describe, expect, it } from "vitest";
import { createAppError, toAppError, type AppError } from "./app-error";

describe("createAppError", () => {
  it("kitölti a katalógusból a magyar mezőket", () => {
    const err = createAppError("ytdlp-not-found", "spawn ENOENT");
    expect(err.code).toBe("ytdlp-not-found");
    expect(err.title).toBe("A yt-dlp nem található");
    expect(err.recoverable).toBe(true);
    expect(err.suggestedAction).toBeDefined();
    expect(err.technicalDetails).toBe("spawn ENOENT");
  });

  it("nem-javítható hibát is helyesen jelöl", () => {
    expect(createAppError("video-unavailable").recoverable).toBe(false);
  });
});

describe("toAppError", () => {
  it("átengedi a már AppError alakú értéket (pl. Rust-hiba)", () => {
    const rustError: AppError = {
      code: "network-error",
      title: "Hálózati hiba",
      message: "megszakadt",
      recoverable: true,
    };
    expect(toAppError(rustError)).toBe(rustError);
  });

  it("Error példányt unknown-ná normalizál a technikai üzenettel", () => {
    const err = toAppError(new Error("boom"));
    expect(err.code).toBe("unknown");
    expect(err.technicalDetails).toBe("boom");
  });

  it("stringet és ismeretlen értéket is kezel", () => {
    expect(toAppError("nyers hiba").technicalDetails).toBe("nyers hiba");
    expect(toAppError({ a: 1 }).technicalDetails).toBe('{"a":1}');
    expect(toAppError(null).technicalDetails).toBeUndefined();
  });
});
