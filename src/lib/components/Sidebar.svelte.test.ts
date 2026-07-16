import { render, screen, fireEvent } from "@testing-library/svelte";
import { beforeEach, describe, expect, it } from "vitest";
import Sidebar from "./Sidebar.svelte";
import { libraries } from "$lib/state/libraries.svelte";
import { ui } from "$lib/state/ui.svelte";
import { config } from "$lib/state/config.svelte";
import { emptyConfig } from "$lib/core/config/defaults";
import { createLibrary } from "$lib/core/library/library-ops";

let jazzId = "";
let podcastId = "";

describe("Sidebar", () => {
  beforeEach(() => {
    // Determinisztikus config két könyvtárral (a store megkerülésével, fix suffixszel).
    let cfg = emptyConfig();
    const jazz = createLibrary(cfg, {
      name: "Jazz válogatás",
      icon: "music",
      sourceType: "url-list",
      targetFolder: "D:\\Zene",
      profileId: "music-collection",
    }, "j1");
    cfg = jazz.config;
    jazzId = jazz.library.id;
    const podcast = createLibrary(cfg, {
      name: "Podcastok",
      icon: "mic",
      sourceType: "playlist",
      playlistUrl: "u",
      targetFolder: "D:\\Podcast",
      profileId: "podcast",
    }, "p1");
    cfg = podcast.config;
    podcastId = podcast.library.id;
    config.config = cfg;

    libraries.select(jazzId);
    ui.setView("library");
    ui.setSidebarFilter("all");
    ui.search = "";
  });

  it("kilistázza a könyvtárakat", () => {
    render(Sidebar);
    expect(screen.getByText("Jazz válogatás")).toBeTruthy();
    expect(screen.getByText("Podcastok")).toBeTruthy();
  });

  it("kattintásra kijelöli a könyvtárat és a könyvtár nézetre vált", async () => {
    ui.setView("history");
    render(Sidebar);
    await fireEvent.click(screen.getByText("Podcastok"));
    expect(libraries.selectedId).toBe(podcastId);
    expect(ui.view).toBe("library");
  });

  it("a keresés szűri a látható könyvtárakat", async () => {
    render(Sidebar);
    ui.search = "podcast";
    await Promise.resolve();
    expect(screen.queryByText("Jazz válogatás")).toBeNull();
    expect(screen.getByText("Podcastok")).toBeTruthy();
  });
});
