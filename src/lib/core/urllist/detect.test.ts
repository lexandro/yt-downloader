import { describe, expect, it } from "vitest";
import { extractHttpUrls } from "./detect";

describe("extractHttpUrls", () => {
  it("finds urls across lines and spaces, in order, deduped", () => {
    const text = [
      "https://youtu.be/abc123",
      "nézd meg: https://www.youtube.com/watch?v=x1 és https://youtu.be/abc123",
    ].join("\n");
    expect(extractHttpUrls(text)).toEqual([
      "https://youtu.be/abc123",
      "https://www.youtube.com/watch?v=x1",
    ]);
  });

  it("strips trailing punctuation but keeps query strings", () => {
    expect(extractHttpUrls("Link: https://youtu.be/abc?t=42.")).toEqual([
      "https://youtu.be/abc?t=42",
    ]);
  });

  it("ignores non-http schemes and plain text", () => {
    expect(extractHttpUrls("ftp://x.com file:///c/a.txt csak szöveg")).toEqual([]);
    expect(extractHttpUrls("")).toEqual([]);
  });
});
