<script lang="ts">
  import Icon from "$lib/components/Icon.svelte";
  import { hu, libraryStatusLabel } from "$lib/core/text/hu";
  import { openPath } from "$lib/ipc";
  import { environment } from "$lib/state/environment.svelte";
  import type { Library } from "$lib/core/domain/library";

  let { library }: { library: Library } = $props();

  const downloadBlocked = $derived(!environment.canDownload);
  const blockTip = $derived(downloadBlocked ? hu.env.downloadBlocked : "");

  function openInExplorer(): void {
    if (library.targetFolder) void openPath(library.targetFolder).catch(() => {});
  }

  const chipClass = $derived(
    library.status === "up-to-date"
      ? "ok"
      : library.status === "new-items"
        ? "new"
        : library.status === "running"
          ? "run"
          : library.status === "check-needed"
            ? "warn"
            : "warn",
  );

  const chipIcon = $derived(
    library.status === "up-to-date"
      ? "check"
      : library.status === "new-items"
        ? "sparkles"
        : library.status === "running"
          ? "loader"
          : "triangle-alert",
  );

  const sourceLabel = $derived(
    library.sourceType === "playlist" ? hu.libraryHeader.sourcePlaylist : hu.libraryHeader.sourceUrlList,
  );
</script>

<div class="lhead">
  <div class="lhead-top">
    <span class="lh-name">{library.name}</span>
    <span class="status-chip {chipClass}">
      <Icon name={chipIcon} size={14} spin={library.status === "running"} />
      {libraryStatusLabel(library.status)}
    </span>
  </div>

  <div class="lh-meta">
    <span class="m">
      <Icon name={library.sourceType === "playlist" ? "list-video" : "list"} size={14} />
      Forrás: <b>{sourceLabel}</b>
    </span>
    <span class="m"><Icon name="folder" size={14} />{hu.libraryHeader.target}: <b>{library.targetFolder}</b></span>
    <span class="m"><Icon name="layers" size={14} />{hu.libraryHeader.profile}: <b>{library.profileId}</b></span>
    {#if library.newCount > 0}
      <span class="m">{hu.libraryHeader.newItems}: <b>{library.newCount}</b></span>
    {/if}
  </div>

  <div class="lh-acts">
    <button class="btn prim sm" disabled={downloadBlocked} title={blockTip}>
      <Icon name="refresh-cw" />{hu.libraryHeader.refresh}
    </button>
    {#if library.newCount > 0}
      <button class="btn outline sm" disabled={downloadBlocked} title={blockTip}>
        <Icon name="download" />{hu.libraryHeader.downloadNew}
      </button>
    {/if}
    <button class="btn outline sm" onclick={openInExplorer}>
      <Icon name="folder-open" />{hu.libraryHeader.openInExplorer}
    </button>
    <button class="btn outline sm"><Icon name="settings" />{hu.libraryHeader.settings}</button>
  </div>
</div>

<style>
  .lhead {
    flex: none;
    padding: 16px 22px;
    border-bottom: 2px solid var(--color-divider);
    background: var(--color-bg);
  }
  .lhead-top {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .lh-name {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 26px;
    letter-spacing: -0.02em;
    line-height: 1.1;
    white-space: nowrap;
  }
  .lh-meta {
    display: flex;
    flex-wrap: wrap;
    margin-top: 7px;
  }
  .lh-meta .m {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12.5px;
    color: var(--color-neutral-700);
    padding-right: 18px;
    margin-right: 2px;
    border-right: 1px solid var(--color-divider);
    margin-bottom: 4px;
  }
  .lh-meta .m:last-child {
    border-right: 0;
  }
  .lh-meta .m b {
    color: var(--color-text);
    font-weight: 600;
  }
  .lh-acts {
    display: flex;
    gap: 8px;
    margin-top: 14px;
    flex-wrap: wrap;
  }
</style>
