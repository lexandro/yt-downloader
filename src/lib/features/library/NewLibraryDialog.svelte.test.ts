import { render, screen, fireEvent } from "@testing-library/svelte";
import { beforeEach, describe, expect, it } from "vitest";
import NewLibraryDialog from "./NewLibraryDialog.svelte";
import { config } from "$lib/state/config.svelte";
import { ui } from "$lib/state/ui.svelte";
import { emptyConfig } from "$lib/core/config/defaults";

describe("NewLibraryDialog", () => {
  beforeEach(() => {
    config.config = emptyConfig();
    ui.newLibraryOpen = true;
  });

  it("a Létrehozás tiltott, amíg a név és célmappa üres", () => {
    render(NewLibraryDialog);
    const create = screen.getByText("Létrehozás").closest("button");
    expect(create?.disabled).toBe(true);
  });

  it("kitöltés után létrehozza és perzisztálja a könyvtárat", async () => {
    render(NewLibraryDialog);
    await fireEvent.input(screen.getByPlaceholderText("pl. Jazz válogatás"), {
      target: { value: "Café del Mar" },
    });
    await fireEvent.input(screen.getByPlaceholderText(/Letöltések/), {
      target: { value: "D:\\Zene\\Cafe" },
    });
    await fireEvent.click(screen.getByText("Létrehozás"));
    // a create() aszinkron lánca (ipc-hívások) settle-öljön a záró állítás előtt
    await new Promise((r) => setTimeout(r, 0));

    expect(config.config.libraries).toHaveLength(1);
    expect(config.config.libraries[0].name).toBe("Café del Mar");
    expect(config.config.libraries[0].targetFolder).toBe("D:\\Zene\\Cafe");
    expect(config.config.libraryOrder).toHaveLength(1);
    expect(ui.newLibraryOpen).toBe(false);
  });
});
