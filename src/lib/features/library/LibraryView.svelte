<script lang="ts">
  import Icon from "$lib/components/Icon.svelte";
  import LibraryHeader from "./LibraryHeader.svelte";
  import MediaTable from "./MediaTable.svelte";
  import { libraries } from "$lib/state/libraries.svelte";
  import { downloads } from "$lib/state/downloads.svelte";
  import { media } from "$lib/state/media.svelte";
  import { ui } from "$lib/state/ui.svelte";
  import { summarize } from "$lib/core/queue/queue";

  const library = $derived(libraries.selected);
  const items = $derived(library ? media.itemsFor(library.id) : []);
  const stats = $derived(summarize(items));
  // Átrendezés csak URL-listás könyvtárban és csak amíg nem fut letöltés (az aktív ne ugorjon).
  const canReorder = $derived(
    !!library && library.sourceType === "url-list" && !downloads.isDownloading(library.id),
  );

  // A kijelölt könyvtár médialistájának betöltése (URL-lista → tételek + metadata).
  $effect(() => {
    const lib = library;
    if (lib) void media.loadLibrary(lib);
  });
</script>

<div class="main">
  {#if library}
    <LibraryHeader {library} />
    <div class="listbar">
      <Icon name="list" size={14} />
      {items.length} elem · {stats.completed} kész · {stats.queued} nincs letöltve{#if stats.active > 0}
        · {stats.active} aktív{/if}{#if stats.failed > 0} · {stats.failed} hiba{/if}{#if stats.missing > 0}
        · <span class="miss">{stats.missing} hiányzó fájl</span>{/if}
      <span class="hint">Jobb kattintás egy tételre a műveletekhez</span>
    </div>
    <div class="content">
      {#if items.length > 0}
        <MediaTable
          {items}
          draggable={canReorder}
          onReorder={(from, to) => library && void media.reorderItem(library, from, to)}
        />
      {:else}
        <div class="empty">
          <Icon name="link" size={40} />
          <p>Ebben a könyvtárban még nincs URL. Adj hozzá URL-eket a forráslistához.</p>
          {#if library.sourceType === "url-list"}
            <button class="btn prim sm" onclick={() => (ui.urlEditorLib = library.id)}>
              <Icon name="link" />URL-ek hozzáadása
            </button>
          {/if}
        </div>
      {/if}
    </div>
  {:else}
    <div class="empty tall">
      <Icon name="folder-plus" size={40} />
      <p>Még nincs könyvtár. Hozd létre az elsőt egy forrással és célmappával.</p>
      <button class="btn prim sm" onclick={() => (ui.newLibraryOpen = true)}>
        <Icon name="folder-plus" />Új könyvtár
      </button>
    </div>
  {/if}
</div>

<style>
  .main {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .listbar {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 9px 22px;
    border-bottom: 1px solid var(--color-divider);
    font-size: 12.5px;
    color: var(--color-neutral-700);
  }
  .listbar .miss {
    color: var(--color-warn-text);
    font-weight: 600;
  }
  .listbar .hint {
    margin-left: auto;
    color: var(--color-neutral-500);
    font-size: 12px;
  }
  .content {
    flex: 1;
    overflow: auto;
    min-height: 0;
    position: relative;
  }
  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding: 64px 24px;
    color: var(--color-neutral-500);
    text-align: center;
  }
  .empty.tall {
    height: 100%;
    justify-content: center;
  }
</style>
