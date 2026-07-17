import { describe, expect, it } from "vitest";
import { tokenizeArgs, argsToText } from "./tokenize";

describe("tokenizeArgs", () => {
  it("egyszerű szóközös felbontás", () => {
    expect(tokenizeArgs("--foo bar --baz")).toEqual(["--foo", "bar", "--baz"]);
  });

  it("üres és csak-whitespace bemenet → üres tömb", () => {
    expect(tokenizeArgs("")).toEqual([]);
    expect(tokenizeArgs("   \t \n ")).toEqual([]);
  });

  it("dupla idézőjel csoportosít, a szóköz nem választ el", () => {
    expect(tokenizeArgs('--add-header "User-Agent: Custom Agent"')).toEqual([
      "--add-header",
      "User-Agent: Custom Agent",
    ]);
  });

  it("szimpla idézőjel is csoportosít", () => {
    expect(tokenizeArgs("--match-title 'Live Session'")).toEqual([
      "--match-title",
      "Live Session",
    ]);
  });

  it("üres idézőjel-token megmarad", () => {
    expect(tokenizeArgs('--foo ""')).toEqual(["--foo", ""]);
  });

  it("Windows-út backslash-e nem escape (nem tűnik el)", () => {
    expect(tokenizeArgs("--cookies C:\\Users\\me\\cookies.txt")).toEqual([
      "--cookies",
      "C:\\Users\\me\\cookies.txt",
    ]);
  });

  it("nincs shell-behelyettesítés: a $VAR és a * változatlan marad", () => {
    expect(tokenizeArgs("--output $HOME/*.mp3")).toEqual(["--output", "$HOME/*.mp3"]);
  });

  it("lezáratlan idézőjel best-effort tokenné válik", () => {
    expect(tokenizeArgs('--foo "unterminated')).toEqual(["--foo", "unterminated"]);
  });

  it("többszörös szóköz összevonódik", () => {
    expect(tokenizeArgs("--a    --b\t--c")).toEqual(["--a", "--b", "--c"]);
  });
});

describe("argsToText round-trip", () => {
  it("szóközös tokent idézőjelbe tesz és visszaolvasható", () => {
    const args = ["--add-header", "User-Agent: X Y", "--verbose"];
    expect(tokenizeArgs(argsToText(args))).toEqual(args);
  });

  it("egyszerű tokeneket nem idéz feleslegesen", () => {
    expect(argsToText(["--foo", "bar"])).toBe("--foo bar");
  });

  it("beágyazott dupla idézőjelet megőriz (szimpla idézőjeles becsomagolás)", () => {
    const args = ["--add-header", 'Cookie: a="b"'];
    expect(tokenizeArgs(argsToText(args))).toEqual(args);
  });
});
