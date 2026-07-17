<script lang="ts">
  import Icon from "$lib/components/Icon.svelte";
  import { ui } from "$lib/state/ui.svelte";
  import { libraries } from "$lib/state/libraries.svelte";
  import { downloads } from "$lib/state/downloads.svelte";
  import { media } from "$lib/state/media.svelte";
  import { openPath, openExternalUrl } from "$lib/ipc";

  const menu = $derived(ui.mediaMenu);
  const library = $derived(libraries.selected);
  const item = $derived(
    menu && library ? media.itemsFor(library.id).find((i) => i.order === menu.order) ?? null : null,
  );

  const canOpenFile = $derived(item?.state === "completed" && !!item?.outputPath);
  const canRedownload = $derived(
    item ? ["completed", "skipped", "missing"].includes(item.state) : false,
  );
  const canSkip = $derived(item ? ["pending", "queued", "failed"].includes(item.state) : false);
  const canPrioritize = $derived(item ? ["pending", "queued"].includes(item.state) : false);

  function close(): void {
    ui.mediaMenu = null;
  }

  function openFile(): void {
    const it = item;
    close();
    if (it) void media.openFile(it);
  }

  function openFolder(): void {
    const folder = library?.targetFolder;
    close();
    if (folder) void openPath(folder).catch(() => {});
  }

  function openYoutube(): void {
    const url = item?.url;
    close();
    if (url) void openExternalUrl(url).catch(() => {});
  }

  function redownload(): void {
    const lib = library;
    const order = menu?.order;
    close();
    if (lib && order !== undefined) downloads.forceRedownload(lib, order);
  }

  function redownloadOtherFormat(): void {
    const order = menu?.order;
    close();
    if (order !== undefined) ui.redownloadOrder = order;
  }

  function skip(): void {
    const lib = library;
    const order = menu?.order;
    close();
    if (lib && order !== undefined) media.skip(lib, order);
  }

  function prioritize(): void {
    const lib = library;
    const order = menu?.order;
    close();
    if (lib && order !== undefined) downloads.bumpToFront(lib.id, order);
  }
</script>

{#if menu && item}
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
    <button class="ci" role="menuitem" disabled={!canOpenFile} onclick={openFile}>
      <Icon name="play" size={16} />Fájl megnyitása
    </button>
    <button class="ci" role="menuitem" onclick={openFolder}>
      <Icon name="folder-open" size={16} />Mappa megnyitása
    </button>
    <button class="ci" role="menuitem" onclick={openYoutube}>
      <Icon name="external-link" size={16} />YouTube-oldal megnyitása
    </button>
    <div class="sep"></div>
    {#if canPrioritize}
      <button class="ci" role="menuitem" onclick={prioritize}>
        <Icon name="arrow-up-down" size={16} />Letöltés előrevétele
      </button>
    {/if}
    {#if canRedownload}
      <button class="ci" role="menuitem" onclick={redownload}>
        <Icon name="refresh-cw" size={16} />Újraletöltés (archívum kihagyása)
      </button>
      <button class="ci" role="menuitem" onclick={redownloadOtherFormat}>
        <Icon name="film" size={16} />Újraletöltés más formátumban…
      </button>
    {/if}
    {#if canSkip}
      <button class="ci" role="menuitem" onclick={skip}>
        <Icon name="check" size={16} />Kihagyás
      </button>
    {/if}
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
    min-width: 250px;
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
  .ci:hover:not(:disabled) {
    background: color-mix(in srgb, var(--color-accent) 10%, transparent);
    color: var(--color-accent-700);
  }
  .ci:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
  .sep {
    height: 1px;
    background: var(--color-divider);
    margin: 4px 0;
  }
</style>
