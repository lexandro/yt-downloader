<script lang="ts">
  import Icon from "$lib/components/Icon.svelte";
  import { ui } from "$lib/state/ui.svelte";
  import { config } from "$lib/state/config.svelte";
  import { libraries } from "$lib/state/libraries.svelte";
  import { confirmDialog, openPath } from "$lib/ipc";

  const menu = $derived(ui.libMenu);
  const lib = $derived(menu ? config.config.libraries.find((l) => l.id === menu.libId) ?? null : null);

  function close(): void {
    ui.libMenu = null;
  }

  async function copy(): Promise<void> {
    const id = menu?.libId;
    close();
    if (id) await config.copyLibrary(id);
  }

  async function remove(): Promise<void> {
    const target = lib;
    close();
    if (!target) return;
    const ok = await confirmDialog(
      `Biztosan törlöd a(z) „${target.name}" könyvtárat? A célmappa fájljai megmaradnak.`,
      "Könyvtár törlése",
    );
    if (ok) {
      await config.deleteLibrary(target.id);
      libraries.ensureSelection();
    }
  }

  function move(delta: number): void {
    const id = menu?.libId;
    close();
    if (id) void config.moveLibrary(id, delta);
  }

  async function openFolder(): Promise<void> {
    const folder = lib?.targetFolder;
    close();
    if (folder) await openPath(folder).catch(() => {});
  }

  function openSettings(): void {
    const id = menu?.libId;
    close();
    if (id) ui.settingsLib = id;
  }
</script>

{#if menu && lib}
  <div
    class="backdrop"
    role="button"
    tabindex="-1"
    onclick={close}
    oncontextmenu={(e) => {
      e.preventDefault();
      close();
    }}
    onkeydown={(e) => e.key === "Escape" && close()}
  ></div>
  <div class="ctxmenu" style="top:{menu.y}px;left:{menu.x}px" role="menu" tabindex="-1">
    <button class="ci" role="menuitem" onclick={() => move(-1)}><Icon name="arrow-up-down" size={16} />Feljebb</button>
    <button class="ci" role="menuitem" onclick={() => move(1)}><Icon name="arrow-up-down" size={16} />Lejjebb</button>
    <div class="sep"></div>
    <button class="ci" role="menuitem" onclick={copy}><Icon name="layers" size={16} />Másolás</button>
    <button class="ci" role="menuitem" onclick={openFolder}><Icon name="folder-open" size={16} />Megnyitás a Fájlkezelőben</button>
    <button class="ci" role="menuitem" onclick={openSettings}><Icon name="settings" size={16} />Beállítások</button>
    <div class="sep"></div>
    <button class="ci danger" role="menuitem" onclick={remove}><Icon name="triangle-alert" size={16} />Törlés…</button>
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 49;
    background: transparent;
    border: 0;
  }
  .ctxmenu {
    position: fixed;
    z-index: 50;
    background: var(--color-bg);
    border: 1px solid var(--color-neutral-500);
    box-shadow: var(--shadow-lg);
    min-width: 220px;
    padding: 4px 0;
    font-size: 13px;
  }
  .ci {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 7px 14px;
    color: var(--color-text);
    background: transparent;
    border: 0;
    cursor: pointer;
    text-align: left;
  }
  .ci:hover {
    background: color-mix(in srgb, var(--color-accent) 10%, transparent);
    color: var(--color-accent-700);
  }
  .ci.danger {
    color: var(--color-accent-800);
  }
  .ci.danger:hover {
    background: var(--color-accent-100);
  }
  .sep {
    height: 1px;
    background: var(--color-divider);
    margin: 4px 0;
  }
</style>
