<script lang="ts">
  import Icon from "./Icon.svelte";
  import { hu, libraryStatusLabel } from "$lib/core/text/hu";
  import { ui, type SidebarFilter, type AppView } from "$lib/state/ui.svelte";
  import { libraries } from "$lib/state/libraries.svelte";
  import type { Library } from "$lib/core/domain/library";

  const filters: { value: SidebarFilter; label: string }[] = [
    { value: "all", label: hu.sidebar.filterAll },
    { value: "new", label: hu.sidebar.filterNew },
    { value: "running", label: hu.sidebar.filterRunning },
    { value: "error", label: hu.sidebar.filterError },
  ];

  const nav: { view: AppView; icon: string; label: string; count?: number }[] = [
    { view: "history", icon: "history", label: hu.sidebar.navHistory },
    { view: "errors", icon: "triangle-alert", label: hu.sidebar.navErrors },
    { view: "profiles", icon: "layers", label: hu.sidebar.navProfiles },
    { view: "log", icon: "scroll-text", label: hu.sidebar.navLog },
  ];

  function matchesFilter(lib: Library, filter: SidebarFilter): boolean {
    if (filter === "all") return true;
    if (filter === "new") return lib.status === "new-items";
    if (filter === "running") return lib.status === "running";
    return lib.status === "error";
  }

  const visible = $derived(
    libraries.items.filter(
      (lib) =>
        matchesFilter(lib, ui.sidebarFilter) &&
        lib.name.toLowerCase().includes(ui.search.trim().toLowerCase()),
    ),
  );

  function badgeClass(lib: Library): string {
    if (lib.status === "error") return "badge err";
    if (lib.status === "check-needed") return "badge warn";
    return "badge";
  }

  function selectLibrary(id: string): void {
    libraries.select(id);
    ui.setView("library");
  }

  function openMenu(e: MouseEvent, id: string): void {
    e.preventDefault();
    ui.libMenu = { x: e.clientX, y: e.clientY, libId: id };
  }
</script>

<aside class="side">
  <div class="side-hd">
    <div class="search">
      <Icon name="search" size={14} />
      <input placeholder={hu.sidebar.searchPlaceholder} bind:value={ui.search} />
    </div>
    <button class="btn outline sm start" onclick={() => (ui.newLibraryOpen = true)}>
      <Icon name="folder-plus" />{hu.toolbar.newLibrary}
    </button>
    <div class="filters">
      {#each filters as f (f.value)}
        <button
          class="filter-opt"
          class:on={ui.sidebarFilter === f.value}
          onclick={() => ui.setSidebarFilter(f.value)}>{f.label}</button
        >
      {/each}
    </div>
  </div>

  <div class="lib-list">
    <div class="lib-group">{hu.sidebar.groupLibraries}</div>
    {#each visible as lib (lib.id)}
      <button
        class="librow"
        class:on={libraries.selectedId === lib.id && ui.view === "library"}
        onclick={() => selectLibrary(lib.id)}
        oncontextmenu={(e) => openMenu(e, lib.id)}
      >
        <span class="lib-ic"><Icon name={lib.icon} size={18} /></span>
        <span class="lib-tx">
          <span class="lib-nm">{lib.name}</span>
          <span class="lib-st">
            {#if lib.status === "running"}<Icon name="loader" size={14} spin />{/if}
            {libraryStatusLabel(lib.status)}
          </span>
        </span>
        {#if lib.newCount > 0 || lib.status === "error" || lib.status === "check-needed"}
          <span class={badgeClass(lib)}>
            {#if lib.status === "check-needed"}<Icon name="triangle-alert" size={14} />{:else}{lib.newCount}{/if}
          </span>
        {/if}
      </button>
    {/each}
  </div>

  <nav class="side-nav">
    {#each nav as n (n.view)}
      <button class="snav" class:on={ui.view === n.view} onclick={() => ui.setView(n.view)}>
        <Icon name={n.icon} size={18} />{n.label}
        {#if n.count}<span class="ct">{n.count}</span>{/if}
      </button>
    {/each}
  </nav>
</aside>

<style>
  .side {
    width: 290px;
    flex: none;
    background: var(--color-bg);
    border-right: 2px solid var(--color-divider);
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .side-hd {
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 9px;
    border-bottom: 1px solid var(--color-divider);
  }
  .search {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 36px;
    padding: 0 10px;
    background: var(--color-surface);
    border: 1px solid var(--color-divider);
    color: var(--color-neutral-700);
  }
  .search input {
    flex: 1;
    min-width: 0;
    border: 0;
    background: transparent;
    font: inherit;
    font-size: 13px;
    color: var(--color-text);
    outline: none;
  }
  .start {
    justify-content: flex-start;
    width: 100%;
  }
  .filters {
    display: flex;
    border: 1px solid var(--color-divider);
  }
  .filter-opt {
    flex: 1;
    padding: 6px 0;
    font-size: 12px;
    color: var(--color-neutral-700);
    cursor: pointer;
    background: transparent;
    border: 0;
    border-left: 1px solid var(--color-divider);
  }
  .filter-opt:first-child {
    border-left: 0;
  }
  .filter-opt.on {
    background: color-mix(in srgb, var(--color-accent) 12%, transparent);
    color: var(--color-accent-700);
    font-weight: 600;
  }
  .lib-list {
    overflow: auto;
    flex: 1;
    min-height: 0;
  }
  .lib-group {
    padding: 12px 12px 4px;
    font-size: 10.5px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--color-neutral-500);
    font-weight: 700;
  }
  .librow {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 11px;
    padding: 9px 12px 9px 13px;
    cursor: pointer;
    background: transparent;
    border: 0;
    border-left: 3px solid transparent;
    text-align: left;
    color: inherit;
  }
  .librow:hover {
    background: color-mix(in srgb, var(--color-text) 5%, transparent);
  }
  .librow.on {
    background: color-mix(in srgb, var(--color-accent) 10%, transparent);
    border-left-color: var(--color-accent);
  }
  .lib-ic {
    width: 30px;
    height: 30px;
    flex: none;
    display: grid;
    place-items: center;
    background: var(--color-surface);
    border: 1px solid var(--color-divider);
    color: var(--color-neutral-700);
  }
  .librow.on .lib-ic {
    color: var(--color-accent);
    border-color: color-mix(in srgb, var(--color-accent) 40%, transparent);
  }
  .lib-tx {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .lib-nm {
    font-size: 13.5px;
    font-weight: 600;
    color: var(--color-text);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .lib-st {
    font-size: 11.5px;
    color: var(--color-neutral-600);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    display: flex;
    align-items: center;
    gap: 5px;
  }
  .side-nav {
    margin-top: auto;
    border-top: 2px solid var(--color-divider);
    padding: 6px 0;
  }
  .snav {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 11px;
    padding: 8px 14px;
    font-size: 13px;
    color: var(--color-neutral-800);
    cursor: pointer;
    background: transparent;
    border: 0;
    text-align: left;
  }
  .snav:hover {
    background: color-mix(in srgb, var(--color-text) 5%, transparent);
  }
  .snav.on {
    background: color-mix(in srgb, var(--color-accent) 10%, transparent);
    color: var(--color-accent-700);
    font-weight: 600;
  }
  .ct {
    margin-left: auto;
    font-size: 11px;
    color: var(--color-neutral-500);
  }
</style>
