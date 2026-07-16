<script lang="ts">
  import Icon from "$lib/components/Icon.svelte";
  import LibraryHeader from "./LibraryHeader.svelte";
  import MediaTable from "./MediaTable.svelte";
  import { libraries } from "$lib/state/libraries.svelte";
  import { ui } from "$lib/state/ui.svelte";

  const library = $derived(libraries.selected);
  const items = $derived(libraries.selectedItems);
</script>

<div class="main">
  {#if library}
    <LibraryHeader {library} />
    <div class="listbar">
      <Icon name="list" size={14} />
      {items.length} elem
      <span class="right">
        <span class="lb-item"><Icon name="arrow-up-down" size={14} />Sorrend</span>
        <span class="lb-item"><Icon name="filter" size={14} />Szűrés</span>
        <span class="lb-item"><Icon name="columns-3" size={14} />Oszlopok</span>
      </span>
    </div>
    <div class="content">
      {#if items.length > 0}
        <MediaTable {items} />
      {:else}
        <div class="empty">
          <Icon name="list" size={40} />
          <p>Ebben a könyvtárban még nincsenek betöltött elemek.</p>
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
    gap: 10px;
    padding: 9px 22px;
    border-bottom: 1px solid var(--color-divider);
    font-size: 12.5px;
    color: var(--color-neutral-700);
  }
  .right {
    margin-left: auto;
    display: flex;
    gap: 14px;
    align-items: center;
  }
  .lb-item {
    display: flex;
    align-items: center;
    gap: 5px;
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
