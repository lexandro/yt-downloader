<script lang="ts">
  import Icon from "./Icon.svelte";
  import { hu } from "$lib/core/text/hu";
  import { ui, type Scope } from "$lib/state/ui.svelte";
  import { environment } from "$lib/state/environment.svelte";
  import { libraries } from "$lib/state/libraries.svelte";
  import { downloads } from "$lib/state/downloads.svelte";
  import { media } from "$lib/state/media.svelte";
  import { config } from "$lib/state/config.svelte";
  import { orderedLibraries } from "$lib/core/library/library-ops";

  // A letöltésindítás a környezetellenőrzés végéig / a hiányzó eszközök pótlásáig tiltott.
  const downloadBlocked = $derived(!environment.canDownload);
  const blockTip = $derived(downloadBlocked ? hu.env.downloadBlocked : "");
  const isDownloading = $derived(downloads.downloading);
  const isPaused = $derived(downloads.paused);

  const scopes: { value: Scope; label: string }[] = [
    { value: "current", label: hu.scope.current },
    { value: "selected", label: hu.scope.selected },
    { value: "all", label: hu.scope.all },
  ];

  const selected = $derived(libraries.selected);

  // A hatókörnek megfelelő könyvtárak. (A „Kijelölt" a több-könyvtár kijelölésig az aktuálist jelenti.)
  function scopedLibraries() {
    if (ui.scope === "all") return orderedLibraries(config.config);
    return selected ? [selected] : [];
  }

  function refreshAndDownload(): void {
    void downloads.refreshAndDownload(scopedLibraries());
  }

  function refreshOnly(): void {
    void media.refreshMany(scopedLibraries());
  }

  function startSelected(): void {
    if (selected) downloads.start(selected);
  }

  function openUrlEditor(): void {
    if (selected && selected.sourceType === "url-list") ui.urlEditorLib = selected.id;
  }
</script>

<div class="toolbar">
  <button
    class="btn prim"
    disabled={downloadBlocked || isDownloading}
    title={blockTip}
    onclick={refreshAndDownload}
  >
    <Icon name="refresh-cw" />{hu.toolbar.refreshAndDownload}
  </button>
  <div class="tbsep"></div>
  <button class="btn" onclick={() => (ui.newLibraryOpen = true)}>
    <Icon name="folder-plus" />{hu.toolbar.newLibrary}
  </button>
  <button
    class="btn"
    disabled={!selected || selected.sourceType !== "url-list"}
    onclick={openUrlEditor}
  >
    <Icon name="link" />{hu.toolbar.addUrl}
  </button>
  <button class="btn" disabled={isDownloading} onclick={refreshOnly}>
    <Icon name="search" />{hu.toolbar.findNew}
  </button>
  <button class="btn" disabled={downloadBlocked || isDownloading} title={blockTip} onclick={startSelected}>
    <Icon name="download" />{hu.toolbar.startDownload}
  </button>
  {#if isPaused}
    <button class="btn" onclick={() => downloads.resumeQueue()}>
      <Icon name="play" />{hu.toolbar.resume}
    </button>
  {:else}
    <button class="btn" disabled={!isDownloading} onclick={() => downloads.pauseQueue()}>
      <Icon name="pause" />{hu.toolbar.pause}
    </button>
  {/if}
  <button class="btn" disabled={!isDownloading && !isPaused} onclick={() => downloads.cancelActive()}>
    <Icon name="x" />{hu.toolbar.stop}
  </button>
  <div class="tbsep"></div>
  <button class="btn" disabled={!selected} onclick={() => selected && (ui.settingsLib = selected.id)}>
    <Icon name="settings" />{hu.toolbar.settings}
  </button>

  <div class="scope">
    {#each scopes as s (s.value)}
      <button class="scope-opt" class:on={ui.scope === s.value} onclick={() => ui.setScope(s.value)}>
        {s.label}
      </button>
    {/each}
  </div>
</div>

<style>
  .toolbar {
    flex: none;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 9px 12px;
    background: var(--color-bg);
    border-bottom: 2px solid var(--color-divider);
  }
  .tbsep {
    width: 1px;
    align-self: stretch;
    background: var(--color-divider);
    margin: 2px 6px;
  }
  .scope {
    margin-left: auto;
    display: inline-flex;
    border: 1px solid var(--color-divider);
  }
  .scope-opt {
    padding: 8px 13px;
    font-size: 12.5px;
    cursor: pointer;
    color: var(--color-neutral-700);
    background: transparent;
    border: 0;
    border-left: 1px solid var(--color-divider);
  }
  .scope-opt:first-child {
    border-left: 0;
  }
  .scope-opt.on {
    background: var(--color-accent);
    color: #fff;
    font-weight: 600;
  }
</style>
