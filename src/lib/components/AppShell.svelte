<script lang="ts">
  import Titlebar from "./Titlebar.svelte";
  import Menubar from "./Menubar.svelte";
  import Toolbar from "./Toolbar.svelte";
  import Sidebar from "./Sidebar.svelte";
  import StatusBar from "./StatusBar.svelte";
  import PlaceholderView from "./PlaceholderView.svelte";
  import Icon from "./Icon.svelte";
  import LibraryView from "$lib/features/library/LibraryView.svelte";
  import DetailPanel from "$lib/features/library/DetailPanel.svelte";
  import NewLibraryDialog from "$lib/features/library/NewLibraryDialog.svelte";
  import UrlListEditor from "$lib/features/library/UrlListEditor.svelte";
  import GlobalRefreshDialog from "$lib/features/library/GlobalRefreshDialog.svelte";
  import RedownloadFormatDialog from "$lib/features/library/RedownloadFormatDialog.svelte";
  import LibrarySettingsDialog from "$lib/features/settings/LibrarySettingsDialog.svelte";
  import GlobalSettingsDialog from "$lib/features/settings/GlobalSettingsDialog.svelte";
  import LibraryContextMenu from "$lib/features/library/LibraryContextMenu.svelte";
  import MediaContextMenu from "$lib/features/library/MediaContextMenu.svelte";
  import EnvironmentView from "$lib/features/environment/EnvironmentView.svelte";
  import LogView from "$lib/features/log/LogView.svelte";
  import ProfilesView from "$lib/features/settings/ProfilesView.svelte";
  import HistoryView from "$lib/features/history/HistoryView.svelte";
  import ToolsManagerDialog from "$lib/features/environment/ToolsManagerDialog.svelte";
  import { hu } from "$lib/core/text/hu";
  import { ui } from "$lib/state/ui.svelte";
  import { environment } from "$lib/state/environment.svelte";

  // A nem-könyvtár nézetek placeholderei (a tartalmuk a jelzett szakaszban készül).
  const PLACEHOLDERS = {
    errors: { icon: "triangle-alert", title: hu.sidebar.navErrors, phase: "6. szakasz" },
    settings: { icon: "settings", title: hu.toolbar.settings, phase: "6. szakasz" },
  } as const;
</script>

<div class="win">
  <Titlebar />
  <Menubar />
  <Toolbar />
  {#if environment.phase === "checking"}
    <div class="envbar">
      <Icon name="loader" size={16} spin />
      {hu.env.checking}
    </div>
  {/if}
  <div class="body">
    <Sidebar />
    {#if ui.view === "library"}
      <LibraryView />
      {#if ui.detailOpen}<DetailPanel />{/if}
    {:else if ui.view === "environment"}
      <EnvironmentView />
    {:else if ui.view === "log"}
      <LogView />
    {:else if ui.view === "profiles"}
      <ProfilesView />
    {:else if ui.view === "history"}
      <HistoryView />
    {:else}
      {@const p = PLACEHOLDERS[ui.view]}
      <PlaceholderView icon={p.icon} title={p.title} phase={p.phase} />
    {/if}
  </div>
  <StatusBar />

  {#if ui.newLibraryOpen}
    <NewLibraryDialog />
  {/if}
  {#if ui.urlEditorLib}
    <UrlListEditor libId={ui.urlEditorLib} />
  {/if}
  {#if ui.globalRefreshOpen}
    <GlobalRefreshDialog />
  {/if}
  {#if ui.redownloadOrder !== null}
    <RedownloadFormatDialog order={ui.redownloadOrder} />
  {/if}
  {#if ui.toolsManagerOpen}
    <ToolsManagerDialog />
  {/if}
  {#if ui.settingsLib}
    <LibrarySettingsDialog libId={ui.settingsLib} />
  {/if}
  {#if ui.globalSettingsOpen}
    <GlobalSettingsDialog />
  {/if}
  <LibraryContextMenu />
  <MediaContextMenu />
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
  .envbar {
    flex: none;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 16px;
    font-size: 13px;
    background: color-mix(in srgb, var(--color-dl) 12%, transparent);
    color: var(--color-dl-text);
    border-bottom: 1px solid var(--color-divider);
  }
</style>
