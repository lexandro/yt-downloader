import { render, screen, fireEvent } from "@testing-library/svelte";
import { describe, it, expect, vi, beforeEach } from "vitest";

// Az ipc-t mockoljuk: a szerkesztő csak read/writeSourceList-et hív érdemben.
const writeSourceList = vi.fn().mockResolvedValue(undefined);
const readSourceList = vi.fn().mockResolvedValue("");
vi.mock("$lib/ipc", () => ({
  readSourceList: (...a: unknown[]) => readSourceList(...a),
  writeSourceList: (...a: unknown[]) => writeSourceList(...a),
  fetchMetadata: vi.fn().mockRejectedValue(new Error("no tauri")),
  libraryArchivePath: vi.fn(),
  runYtdlp: vi.fn(),
  cancelProcess: vi.fn(),
  onProcessOutput: vi.fn().mockResolvedValue(() => {}),
  onProcessExit: vi.fn().mockResolvedValue(() => {}),
}));

import UrlListEditor from "./UrlListEditor.svelte";
import { config } from "$lib/state/config.svelte";
import { emptyConfig } from "$lib/core/config/defaults";
import { createLibrary } from "$lib/core/library/library-ops";

let libId = "";

describe("UrlListEditor", () => {
  beforeEach(() => {
    writeSourceList.mockClear();
    readSourceList.mockResolvedValue("");
    const created = createLibrary(emptyConfig(), {
      name: "Jazz",
      icon: "music",
      sourceType: "url-list",
      targetFolder: "D:\\Zene",
      profileId: "music-collection",
    }, "j1");
    config.config = created.config;
    libId = created.library.id;
  });

  it("a beillesztett piszkozatot a Hozzáadás nélkül, mentéskor is elmenti", async () => {
    render(UrlListEditor, { libId });
    await fireEvent.input(screen.getByPlaceholderText(/Illessz be/), {
      target: { value: "https://youtube.com/watch?v=A" },
    });
    await fireEvent.click(screen.getByText("Mentés"));
    await new Promise((r) => setTimeout(r, 0));

    expect(writeSourceList).toHaveBeenCalledWith(libId, "https://youtube.com/watch?v=A");
  });

  it("Hozzáadás után a listába kerül és menthető", async () => {
    render(UrlListEditor, { libId });
    await fireEvent.input(screen.getByPlaceholderText(/Illessz be/), {
      target: { value: "https://youtube.com/watch?v=B\nhttps://youtube.com/watch?v=C" },
    });
    await fireEvent.click(screen.getByText("Hozzáadás"));
    await fireEvent.click(screen.getByText("Mentés"));
    await new Promise((r) => setTimeout(r, 0));

    expect(writeSourceList).toHaveBeenCalledWith(
      libId,
      "https://youtube.com/watch?v=B\nhttps://youtube.com/watch?v=C",
    );
  });
});
