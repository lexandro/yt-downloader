import { describe, expect, it } from "vitest";
import { sanitizeWindowsFilename, formatIndex } from "./filename";

describe("sanitizeWindowsFilename", () => {
  it("kicseréli a tiltott karaktereket", () => {
    expect(sanitizeWindowsFilename('a<b>c:d"e/f\\g|h?i*j')).toBe("a_b_c_d_e_f_g_h_i_j");
  });

  it("levágja a záró pontot és szóközt", () => {
    expect(sanitizeWindowsFilename("nev...  ")).toBe("nev");
  });

  it("elkerüli a fenntartott eszközneveket", () => {
    expect(sanitizeWindowsFilename("CON")).toBe("_CON");
    expect(sanitizeWindowsFilename("lpt1")).toBe("_lpt1");
  });

  it("betartja a hosszkorlátot", () => {
    expect(sanitizeWindowsFilename("a".repeat(200), 10)).toBe("a".repeat(10));
  });

  it("üres eredményre tartaléknevet ad", () => {
    expect(sanitizeWindowsFilename("...")).toBe("cim_nelkul");
  });

  it("megőrzi az ékezetes betűket", () => {
    expect(sanitizeWindowsFilename("Café del Mar")).toBe("Café del Mar");
  });
});

describe("formatIndex", () => {
  it("nullákkal tölt a megadott szélességre", () => {
    expect(formatIndex(1, 3)).toBe("001");
    expect(formatIndex(42, 3)).toBe("042");
    expect(formatIndex(7, 4)).toBe("0007");
  });

  it("nem vág le nagyobb számot", () => {
    expect(formatIndex(1234, 3)).toBe("1234");
  });
});
