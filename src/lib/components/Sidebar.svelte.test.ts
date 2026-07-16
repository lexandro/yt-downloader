import { render, screen, fireEvent } from "@testing-library/svelte";
import { beforeEach, describe, expect, it } from "vitest";
import Sidebar from "./Sidebar.svelte";
import { libraries } from "$lib/state/libraries.svelte";
import { ui } from "$lib/state/ui.svelte";

describe("Sidebar", () => {
  beforeEach(() => {
    // A globális állapot visszaállítása, hogy a tesztek függetlenek legyenek.
    libraries.select("lib-jazz");
    ui.setView("library");
    ui.setSidebarFilter("all");
    ui.search = "";
  });

  it("kilistázza a könyvtárakat", () => {
    render(Sidebar);
    expect(screen.getByText("Jazz válogatás")).toBeTruthy();
    expect(screen.getByText("Esti mesék")).toBeTruthy();
  });

  it("kattintásra kijelöli a könyvtárat és a könyvtár nézetre vált", async () => {
    render(Sidebar);
    await fireEvent.click(screen.getByText("Esti mesék"));
    expect(libraries.selectedId).toBe("lib-mesek");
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
