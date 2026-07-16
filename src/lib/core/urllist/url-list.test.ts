import { describe, expect, it } from "vitest";
import {
  parseUrlList,
  serializeUrlList,
  extractUrls,
  normalizePaste,
  findDuplicateUrls,
  urlsToLines,
} from "./url-list";

const SAMPLE = `# Jazz forrás
https://youtube.com/watch?v=a

https://youtube.com/watch?v=b`;

describe("parse + serialize", () => {
  it("roundtrip megőrzi a kommenteket és üres sorokat", () => {
    expect(serializeUrlList(parseUrlList(SAMPLE))).toBe(SAMPLE);
  });

  it("felismeri a sortípusokat", () => {
    const lines = parseUrlList(SAMPLE);
    expect(lines[0]).toEqual({ type: "comment", text: "# Jazz forrás" });
    expect(lines[2]).toEqual({ type: "blank" });
    expect(lines[3]).toEqual({ type: "url", url: "https://youtube.com/watch?v=b" });
  });
});

describe("extractUrls", () => {
  it("csak az URL-eket adja vissza a fájl sorrendjében", () => {
    expect(extractUrls(parseUrlList(SAMPLE))).toEqual([
      "https://youtube.com/watch?v=a",
      "https://youtube.com/watch?v=b",
    ]);
  });
});

describe("normalizePaste", () => {
  it("egységesíti a sortöréseket és elhagyja az üres/komment sorokat", () => {
    const pasted = "https://a\r\n\r\n  https://b  \n# komment\nhttps://c";
    expect(normalizePaste(pasted)).toEqual(["https://a", "https://b", "https://c"]);
  });
});

describe("findDuplicateUrls", () => {
  it("a duplikált URL-eket egyszer sorolja fel", () => {
    expect(findDuplicateUrls(["a", "b", "a", "c", "b"])).toEqual(["a", "b"]);
  });

  it("üres tömbre üreset ad", () => {
    expect(findDuplicateUrls(["a", "b"])).toEqual([]);
  });
});

describe("urlsToLines", () => {
  it("tiszta URL-tömbből url-sorokat épít", () => {
    expect(serializeUrlList(urlsToLines(["x", "y"]))).toBe("x\ny");
  });
});
