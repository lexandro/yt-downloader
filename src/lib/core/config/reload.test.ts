import { describe, expect, it } from "vitest";
import { classifyReload } from "./reload";

describe("classifyReload", () => {
  it("a saját írásunk visszhangját eldobja", () => {
    expect(classifyReload("A", "A")).toBe("ignore-self");
  });

  it("eltérő tartalmat külső módosításként alkalmaz", () => {
    expect(classifyReload("B", "A")).toBe("apply-external");
  });

  it("ismeretlen korábbi állapotnál (null) alkalmaz", () => {
    expect(classifyReload("A", null)).toBe("apply-external");
  });
});
