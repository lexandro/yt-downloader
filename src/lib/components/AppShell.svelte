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
  import DuplicatesDialog from "$lib/features/library/DuplicatesDialog.svelte";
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
  import { config } from "$lib/state/config.svelte";
  import { libraries } from "$lib/state/libraries.svelte";
  import { downloads } from "$lib/state/downloads.svelte";
  import { media } from "$lib/state/media.svelte";
  import { clipboard } from "$lib/state/clipboard.svelte";
  import { scheduler } from "$lib/state/scheduler.svelte";
  import { update } from "$lib/state/update.svelte";
  import { formatBytes } from "$lib/core/format/bytes";
  import { extractHttpUrls } from "$lib/core/urllist/detect";

  // A nem-könyvtár nézetek placeholderei (a tartalmuk a jelzett szakaszban készül).
  const PLACEHOLDERS = {
    errors: { icon: "triangle-alert", title: hu.sidebar.navErrors, phase: "6. szakasz" },
    settings: { icon: "settings", title: hu.toolbar.settings, phase: "6. szakasz" },
  } as const;

  // — URL drag&drop + vágólap-ajánló (12. szakasz) —

  let dragOver = $state(false);

  /** Az URL-ek célkönyvtára: a kiválasztott, ha URL-listás; különben nincs cél. */
  const urlTarget = $derived(
    libraries.selected?.sourceType === "url-list" ? libraries.selected : null,
  );

  // A vágólap-figyelés a beállítást követi (be-/kikapcsolásnál azonnal reagál).
  $effect(() => {
    if (config.config.global.watchClipboard) clipboard.start();
    else clipboard.stop();
  });

  // Az app-on belüli időzített frissítés is a beállítást követi.
  $effect(() => {
    scheduler.sync(config.config.global.autoRefreshMinutes);
  });

  function hasTextDrag(e: DragEvent): boolean {
    const types = e.dataTransfer?.types ?? [];
    return [...types].some((t) => t === "text/uri-list" || t === "text/plain");
  }

  function onDragOver(e: DragEvent): void {
    if (!urlTarget || !hasTextDrag(e)) return;
    e.preventDefault();
    dragOver = true;
  }

  function onDrop(e: DragEvent): void {
    dragOver = false;
    if (!urlTarget) return;
    const text =
      e.dataTransfer?.getData("text/uri-list") || e.dataTransfer?.getData("text/plain") || "";
    const urls = extractHttpUrls(text);
    if (urls.length > 0) {
      e.preventDefault();
      void media.addUrls(urlTarget, urls);
    }
  }

  function acceptClipboard(): void {
    const urls = clipboard.suggestion;
    clipboard.dismiss();
    if (urlTarget && urls) void media.addUrls(urlTarget, urls);
  }
</script>

<div
  class="win"
  role="application"
  ondragover={onDragOver}
  ondragleave={() => (dragOver = false)}
  ondrop={onDrop}
>
  <Titlebar />
  <Menubar />
  <Toolbar />
  {#if update.available && !update.dismissed}
    <div class="updatebar">
      <Icon name="sparkles" size={16} />
      <span class="cliptext">
        Új verzió érhető el: <b>{update.available.version}</b>{update.available.notes ? ` — ${update.available.notes}` : ""}
      </span>
      {#if update.installing}
        <span class="upprog">
          <Icon name="loader" size={14} spin />
          {update.progress?.total
            ? `${formatBytes(update.progress.downloaded)} / ${formatBytes(update.progress.total)}`
            : "Letöltés…"}
        </span>
      {:else}
        <button class="btn prim sm" onclick={() => void update.install()}>
          <Icon name="download" />{update.portable ? "Letöltési oldal" : "Telepítés és újraindítás"}
        </button>
        <button class="btn outline sm" onclick={() => update.dismiss()}>Később</button>
      {/if}
    </div>
  {/if}
  {#if clipboard.suggestion && urlTarget}
    <div class="cliphint">
      <Icon name="link-2" size={16} />
      <span class="cliptext">
        URL a vágólapon ({clipboard.suggestion.length} db) — hozzáadod ehhez: <b>{urlTarget.name}</b>?
      </span>
      <button class="btn prim sm" onclick={acceptClipboard}><Icon name="check" />Hozzáadás</button>
      <button class="btn outline sm" onclick={() => clipboard.dismiss()}>Elvetés</button>
    </div>
  {/if}
  {#if dragOver && urlTarget}
    <div class="dropzone">
      <Icon name="link" size={36} />
      <p>Engedd el az URL-t — hozzáadás ehhez: <b>{urlTarget.name}</b></p>
    </div>
  {/if}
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
  {#if ui.duplicatesOpen}
    <DuplicatesDialog />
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
    position: relative; /* a .dropzone overlay viszonyítási kerete */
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
  .updatebar {
    flex: none;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 16px;
    font-size: 13px;
    background: color-mix(in srgb, var(--color-post, #8e6cc0) 12%, transparent);
    border-bottom: 1px solid var(--color-divider);
  }
  .upprog {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 12.5px;
    color: var(--color-neutral-700);
    font-variant-numeric: tabular-nums;
  }
  .cliphint {
    flex: none;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 16px;
    font-size: 13px;
    background: color-mix(in srgb, var(--color-accent) 10%, transparent);
    border-bottom: 1px solid var(--color-divider);
  }
  .cliptext {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .dropzone {
    position: absolute;
    inset: 0;
    z-index: 60;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    background: color-mix(in srgb, var(--color-bg) 82%, transparent);
    border: 3px dashed var(--color-accent);
    color: var(--color-accent-700);
    font-size: 15px;
    pointer-events: none;
  }
</style>
