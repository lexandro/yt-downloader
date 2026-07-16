import { describe, expect, it } from "vitest";
import { formatBytes } from "./bytes";

describe("formatBytes", () => {
  it("bájtot ad vissza 1024 alatt", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(512)).toBe("512 B");
  });

  it("MB-t magyar tizedesvesszővel formáz", () => {
    expect(formatBytes(13_421_773)).toBe("12,8 MB");
  });

  it("GB-t is kezel", () => {
    expect(formatBytes(442_381_500_416)).toBe("412 GB");
  });

  it("érvénytelen bemenetre gondolatjelet ad", () => {
    expect(formatBytes(-1)).toBe("—");
    expect(formatBytes(NaN)).toBe("—");
  });
});
