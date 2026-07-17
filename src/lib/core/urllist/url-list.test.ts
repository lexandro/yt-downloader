import { describe, expect, it } from "vitest";
import {
  parseUrlList,
  serializeUrlList,
  extractUrls,
  normalizePaste,
  findDuplicateUrls,
  urlsToLines,
  reorderUrls,
  appendUrls,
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

describe("appendUrls", () => {
  it("appends only fresh urls, keeping comments and dropping trailing blanks", () => {
    const lines = parseUrlList("# fejléc\nhttps://a\n\n");
    const { lines: out, added } = appendUrls(lines, ["https://a", "https://b"]);
    expect(added).toBe(1);
    expect(serializeUrlList(out)).toBe("# fejléc\nhttps://a\nhttps://b");
  });

  it("returns input unchanged when nothing new", () => {
    const lines = parseUrlList("https://a");
    const { lines: out, added } = appendUrls(lines, ["https://a"]);
    expect(added).toBe(0);
    expect(out).toBe(lines);
  });

  it("appends to an empty list without leading blanks", () => {
    const { lines: out, added } = appendUrls(parseUrlList(""), ["https://x"]);
    expect(added).toBe(1);
    expect(serializeUrlList(out)).toBe("https://x");
  });
});

describe("reorderUrls", () => {
  const lines = () =>
    parseUrlList(["# A fejléce", "A", "# B fejléce", "B", "C", "# záró"].join("\n"));

  it("a mozgatott URL a saját komment-fejlécével együtt kerül át", () => {
    // B (index 1) az elejére (index 0)
    const out = serializeUrlList(reorderUrls(lines(), 1, 0));
    expect(out).toBe(["# B fejléce", "B", "# A fejléce", "A", "C", "# záró"].join("\n"));
  });

  it("URL-index szerint mozgat (a kommentek nem számítanak indexnek)", () => {
    // C (index 2) az elejére
    expect(extractUrls(reorderUrls(lines(), 2, 0))).toEqual(["C", "A", "B"]);
  });

  it("a záró sorok a végén maradnak", () => {
    const out = serializeUrlList(reorderUrls(lines(), 0, 2));
    expect(out.endsWith("# záró")).toBe(true);
  });

  it("azonos vagy érvénytelen index → változatlan", () => {
    expect(reorderUrls(lines(), 1, 1)).toEqual(lines());
    expect(reorderUrls(lines(), 5, 0)).toEqual(lines());
  });
});
