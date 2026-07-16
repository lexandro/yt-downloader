import { describe, expect, it } from "vitest";
import { formatDuration } from "./duration";

describe("formatDuration", () => {
  it("perc:másodperc alak", () => {
    expect(formatDuration(337)).toBe("5:37");
    expect(formatDuration(9)).toBe("0:09");
  });

  it("óra:perc:másodperc alak", () => {
    expect(formatDuration(3725)).toBe("1:02:05");
  });

  it("hiányzó/érvénytelen érték", () => {
    expect(formatDuration(null)).toBe("—");
    expect(formatDuration(undefined)).toBe("—");
    expect(formatDuration(-1)).toBe("—");
  });
});
