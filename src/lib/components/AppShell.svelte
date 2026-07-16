<script lang="ts">
  import Titlebar from "./Titlebar.svelte";
  import Menubar from "./Menubar.svelte";
  import Toolbar from "./Toolbar.svelte";
  import Sidebar from "./Sidebar.svelte";
  import StatusBar from "./StatusBar.svelte";
  import PlaceholderView from "./PlaceholderView.svelte";
  import LibraryView from "$lib/features/library/LibraryView.svelte";
  import NewLibraryDialog from "$lib/features/library/NewLibraryDialog.svelte";
  import LibraryContextMenu from "$lib/features/library/LibraryContextMenu.svelte";
  import { hu } from "$lib/core/text/hu";
  import { ui } from "$lib/state/ui.svelte";

  // A nem-könyvtár nézetek placeholderei (a tartalmuk a jelzett szakaszban készül).
  const PLACEHOLDERS = {
    history: { icon: "history", title: hu.sidebar.navHistory, phase: "9. szakasz" },
    errors: { icon: "triangle-alert", title: hu.sidebar.navErrors, phase: "6. szakasz" },
    profiles: { icon: "layers", title: hu.sidebar.navProfiles, phase: "7. szakasz" },
    log: { icon: "scroll-text", title: hu.sidebar.navLog, phase: "6. szakasz" },
    environment: { icon: "shield-check", title: "Környezeti állapot", phase: "3. szakasz" },
    settings: { icon: "settings", title: hu.toolbar.settings, phase: "2. szakasz" },
  } as const;
</script>

<div class="win">
  <Titlebar />
  <Menubar />
  <Toolbar />
  <div class="body">
    <Sidebar />
    {#if ui.view === "library"}
      <LibraryView />
    {:else}
      {@const p = PLACEHOLDERS[ui.view]}
      <PlaceholderView icon={p.icon} title={p.title} phase={p.phase} />
    {/if}
  </div>
  <StatusBar />

  {#if ui.newLibraryOpen}
    <NewLibraryDialog />
  {/if}
  <LibraryContextMenu />
</div>

<style>
  .win {
    height: 100vh;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background: var(--color-bg);
  }
  .body {
    flex: 1;
    display: flex;
    min-height: 0;
  }
</style>
