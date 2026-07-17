<script lang="ts">
  import { hu } from "$lib/core/text/hu";
  import { ui } from "$lib/state/ui.svelte";
  import { config } from "$lib/state/config.svelte";
  import { libraries } from "$lib/state/libraries.svelte";
  import { downloads } from "$lib/state/downloads.svelte";
  import { media } from "$lib/state/media.svelte";
  import { storage } from "$lib/state/storage.svelte";
  import { update } from "$lib/state/update.svelte";
  import { applyTheme } from "$lib/theme";
  import {
    pickSavePath,
    pickFile,
    openPath,
    closeWindow,
    confirmDialog,
    messageDialog,
  } from "$lib/ipc";

  type Item = { label: string; run?: () => void; disabled?: boolean } | { sep: true };
  type Menu = { name: string; items: Item[] };

  let open = $state<number | null>(null);

  function close(): void {
    open = null;
  }

  function run(item: Item): void {
    if ("sep" in item || item.disabled || !item.run) return;
    close();
    item.run();
  }

  async function doExport(): Promise<void> {
    const dest = await pickSavePath("yt-downloader-backup.zip");
    if (dest) await config.exportTo(dest).catch(() => {});
  }

  async function doImport(): Promise<void> {
    const src = await pickFile([{ name: "Backup ZIP", extensions: ["zip"] }]);
    if (!src) return;
    const ok = await confirmDialog(
      "Az importálás felülírja a jelenlegi beállításokat. Előtte automatikus mentés készül. Folytatod?",
      "Beállítások importálása",
    );
    if (!ok) return;
    const result = await config.importFrom(src);
    if (result.ok) libraries.ensureSelection();
    else await messageDialog(result.error, "Az importálás sikertelen");
  }

  function openSelectedFolder(): void {
    const folder = libraries.selected?.targetFolder;
    if (folder) void openPath(folder).catch(() => {});
  }

  const noSel = $derived(libraries.selectedId === null);

  const menus = $derived<Menu[]>([
    {
      name: hu.menu.file,
      items: [
        { label: hu.toolbar.newLibrary, run: () => (ui.newLibraryOpen = true) },
        { sep: true },
        { label: "Globális beállítások…", run: () => (ui.globalSettingsOpen = true) },
        { label: "Beállítások exportálása…", run: doExport },
        { label: "Beállítások importálása…", run: doImport },
        { sep: true },
        { label: hu.storage.openDataDir, run: () => void storage.openDir() },
        { sep: true },
        { label: "Kilépés", run: () => void closeWindow().catch(() => {}) },
      ],
    },
    {
      name: hu.menu.library,
      items: [
        { label: hu.libraryHeader.openInExplorer, run: openSelectedFolder, disabled: noSel },
        {
          label: "Másolás",
          run: () => libraries.selectedId && void config.copyLibrary(libraries.selectedId),
          disabled: noSel,
        },
        {
          label: "Törlés…",
          run: () => void deleteSelected(),
          disabled: noSel,
        },
        {
          label: "Beállítások",
          run: () => libraries.selectedId && (ui.settingsLib = libraries.selectedId),
          disabled: noSel,
        },
        { sep: true },
        {
          label: "Frissítés",
          run: () => libraries.selected && void media.refreshLibrary(libraries.selected),
          disabled: noSel,
        },
      ],
    },
    {
      name: hu.menu.download,
      items: [
        { label: "Összes frissítése (áttekintés)…", run: () => (ui.globalRefreshOpen = true) },
        downloads.paused
          ? { label: hu.toolbar.resume, run: () => downloads.resumeQueue() }
          : { label: hu.toolbar.pause, run: () => downloads.pauseQueue(), disabled: !downloads.downloading },
        { label: hu.toolbar.stop, run: () => void downloads.cancelActive(), disabled: !downloads.downloading && !downloads.paused },
        { label: "Sikertelenek újrapróbálása", run: () => downloads.retryAllFailed(), disabled: !downloads.hasFailed },
      ],
    },
    {
      name: hu.menu.view,
      items: [
        { label: "Részletező panel", run: () => ui.toggleDetail() },
        { label: "Sötét mód", run: toggleDark },
        { label: "Globális beállítások…", run: () => (ui.globalSettingsOpen = true) },
      ],
    },
    {
      name: hu.menu.tools,
      items: [
        { label: "Környezeti állapot", run: () => ui.setView("environment") },
        { label: "Napló megnyitása", run: () => ui.setView("log") },
        { label: "Eszközkezelő (managed tools)…", run: () => (ui.toolsManagerOpen = true) },
        { sep: true },
        { label: "Duplikátumok keresése…", run: () => (ui.duplicatesOpen = true) },
      ],
    },
    {
      name: hu.menu.help,
      items: [
        { label: "Frissítés keresése…", run: () => void update.check(true) },
        { label: "Névjegy", run: () => void messageDialog(hu.appName, "Névjegy") },
      ],
    },
  ]);

  function toggleDark(): void {
    const next = config.config.global.theme === "dark" ? "light" : "dark";
    applyTheme(next);
    void config.updateGlobal({ theme: next });
  }

  async function deleteSelected(): Promise<void> {
    const lib = libraries.selected;
    if (!lib) return;
    const ok = await confirmDialog(`Biztosan törlöd a(z) „${lib.name}" könyvtárat?`, "Könyvtár törlése");
    if (ok) {
      await config.deleteLibrary(lib.id);
      libraries.ensureSelection();
    }
  }
</script>

<svelte:window onclick={() => open !== null && close()} />

<div class="menubar">
  {#each menus as menu, i (menu.name)}
    <div class="menu">
      <button
        class="mi"
        class:on={open === i}
        onclick={(e) => {
          e.stopPropagation();
          open = open === i ? null : i;
        }}
      >
        {menu.name}
      </button>
      {#if open === i}
        <div class="dropdown" role="menu" tabindex="-1">
          {#each menu.items as item, j (j)}
            {#if "sep" in item}
              <div class="sep"></div>
            {:else}
              <button class="dd-item" role="menuitem" disabled={item.disabled} onclick={() => run(item)}>
                {item.label}
              </button>
            {/if}
          {/each}
        </div>
      {/if}
    </div>
  {/each}
</div>

<style>
  .menubar {
    height: 34px;
    flex: none;
    display: flex;
    align-items: stretch;
    padding: 0 6px;
    background: var(--color-bg);
    border-bottom: 1px solid var(--color-divider);
    position: relative;
    z-index: 30;
  }
  .menu {
    position: relative;
    display: flex;
  }
  .mi {
    display: flex;
    align-items: center;
    padding: 0 12px;
    font-size: 13.5px;
    color: var(--color-neutral-900);
    cursor: default;
    background: transparent;
    border: 0;
    font-family: inherit;
  }
  .mi:hover {
    background: color-mix(in srgb, var(--color-text) 7%, transparent);
  }
  .mi.on {
    background: color-mix(in srgb, var(--color-accent) 12%, transparent);
    color: var(--color-accent-700);
  }
  .dropdown {
    position: absolute;
    top: 34px;
    left: 0;
    min-width: 230px;
    background: var(--color-bg);
    border: 1px solid var(--color-neutral-500);
    box-shadow: var(--shadow-lg);
    padding: 4px 0;
    z-index: 31;
  }
  .dd-item {
    width: 100%;
    text-align: left;
    padding: 7px 16px;
    font-size: 13px;
    color: var(--color-text);
    background: transparent;
    border: 0;
    cursor: pointer;
  }
  .dd-item:hover:not(:disabled) {
    background: color-mix(in srgb, var(--color-accent) 10%, transparent);
    color: var(--color-accent-700);
  }
  .dd-item:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
  .sep {
    height: 1px;
    background: var(--color-divider);
    margin: 4px 0;
  }
</style>
