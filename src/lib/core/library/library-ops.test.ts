import { describe, expect, it } from "vitest";
import {
  slugify,
  generateLibraryId,
  createLibrary,
  copyLibrary,
  deleteLibrary,
  moveLibrary,
  orderedLibraries,
  updateLibrary,
  type NewLibraryInput,
} from "./library-ops";
import { emptyConfig } from "../config/defaults";
import type { AppConfig } from "../config/types";

const NEW: NewLibraryInput = {
  name: "Jazz válogatás",
  icon: "music",
  sourceType: "url-list",
  targetFolder: "D:\\Zene",
  profileId: "music-collection",
};

function withTwo(): AppConfig {
  let cfg = emptyConfig();
  cfg = createLibrary(cfg, { ...NEW, name: "Első" }, "a1").config;
  cfg = createLibrary(cfg, { ...NEW, name: "Második" }, "b2").config;
  return cfg;
}

describe("slugify", () => {
  it("ékezeteket eltávolít és kötőjelesít", () => {
    expect(slugify("Café del Mar")).toBe("cafe-del-mar");
    expect(slugify("Jazz válogatás")).toBe("jazz-valogatas");
  });
});

describe("generateLibraryId", () => {
  it("ütközésnél számmal bővít", () => {
    expect(generateLibraryId("Jazz", [], "x")).toBe("jazz-x");
    expect(generateLibraryId("Jazz", ["jazz-x"], "x")).toBe("jazz-x-2");
  });
});

describe("createLibrary", () => {
  it("hozzáadja a könyvtárat és a sorrend végére teszi", () => {
    const { config, library } = createLibrary(emptyConfig(), NEW, "a1");
    expect(library.id).toBe("jazz-valogatas-a1");
    expect(config.libraries).toHaveLength(1);
    expect(config.libraryOrder).toEqual(["jazz-valogatas-a1"]);
  });

  it("playlist forrásnál megőrzi az URL-t, URL-listánál nem", () => {
    const pl = createLibrary(emptyConfig(), { ...NEW, sourceType: "playlist", playlistUrl: "u" }, "p")
      .library;
    expect(pl.playlistUrl).toBe("u");
    expect(createLibrary(emptyConfig(), NEW, "u").library.playlistUrl).toBeUndefined();
  });
});

describe("copyLibrary", () => {
  it("másolatot szúr be az eredeti után", () => {
    const cfg = createLibrary(emptyConfig(), NEW, "a1").config;
    const copied = copyLibrary(cfg, "jazz-valogatas-a1", "c2");
    expect(copied.libraries).toHaveLength(2);
    expect(copied.libraries[1].name).toBe("Jazz válogatás (másolat)");
    expect(copied.libraryOrder[1]).toBe(copied.libraries[1].id);
  });
});

describe("deleteLibrary", () => {
  it("eltávolítja a könyvtárat és a sorrendből is", () => {
    const cfg = deleteLibrary(withTwo(), "elso-a1");
    expect(cfg.libraries.map((l) => l.id)).toEqual(["masodik-b2"]);
    expect(cfg.libraryOrder).toEqual(["masodik-b2"]);
  });
});

describe("moveLibrary + orderedLibraries", () => {
  it("mozgatja a sorrendben és tükröződik az ordered listában", () => {
    const cfg = moveLibrary(withTwo(), "masodik-b2", -1);
    expect(cfg.libraryOrder).toEqual(["masodik-b2", "elso-a1"]);
    expect(orderedLibraries(cfg).map((l) => l.name)).toEqual(["Második", "Első"]);
  });

  it("a szélén túl nem mozdít", () => {
    const cfg = withTwo();
    expect(moveLibrary(cfg, "elso-a1", -1).libraryOrder).toEqual(cfg.libraryOrder);
  });
});

describe("updateLibrary", () => {
  it("összefésüli a patchet a könyvtárba", () => {
    const cfg = updateLibrary(withTwo(), "elso-a1", { targetFolder: "E:\\Uj" });
    expect(cfg.libraries.find((l) => l.id === "elso-a1")?.targetFolder).toBe("E:\\Uj");
  });
});
