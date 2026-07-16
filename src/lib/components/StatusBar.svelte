<script lang="ts">
  import Icon from "./Icon.svelte";
  import { hu } from "$lib/core/text/hu";
  import { storage } from "$lib/state/storage.svelte";
  import { config } from "$lib/state/config.svelte";
  import { environment } from "$lib/state/environment.svelte";
  import { ui } from "$lib/state/ui.svelte";
  import { downloads } from "$lib/state/downloads.svelte";

  const activeCount = $derived(downloads.downloading ? 1 : 0);
  const activeSpeed = $derived(downloads.active?.speed ?? "—");

  const envLabel = $derived(
    environment.phase === "checking"
      ? hu.env.checkingShort
      : environment.canDownload
        ? hu.statusBar.envOk
        : "yt-dlp környezet: Hiányzó komponens",
  );
  const envClass = $derived(
    environment.phase === "checking" ? "" : environment.canDownload ? "ok" : "warn",
  );

  // Az env-állapot, sebesség és szabad lemezterület valós adata a 3. szakaszban
  // kerül be. A tárolási mód már most valós (Rust get_storage_info) és kattintható.
  const storageLabel = $derived(
    storage.info?.mode === "portable"
      ? hu.storage.portable
      : storage.info?.mode === "installed"
        ? hu.storage.installed
        : "—",
  );
</script>

<footer class="sbar">
  <button class="sbi clickable {envClass}" onclick={() => ui.setView("environment")}>
    <Icon name={environment.phase === "checking" ? "loader" : "shield-check"} size={14} spin={environment.phase === "checking"} />{envLabel}
  </button>
  <span class="sbi" class:dl={activeCount > 0}
    ><Icon name="download" size={14} />{hu.statusBar.activeDownloads}: {activeCount}</span
  >
  <span class="sbi"><Icon name="gauge" size={14} />{hu.statusBar.speed}: {activeSpeed}</span>
  {#if config.parseError}
    <span class="sbi warn"><Icon name="triangle-alert" size={14} />Hibás konfiguráció — utolsó érvényes állapot</span>
  {:else if config.externallyReloaded}
    <span class="sbi"><Icon name="refresh-cw" size={14} />Konfiguráció frissítve (külső módosítás)</span>
  {/if}
  <button
    class="sbi push clickable"
    title={storage.info?.dataDir ?? hu.storage.openDataDir}
    onclick={() => storage.openDir()}
  >
    <Icon name="hard-drive" size={14} />{storageLabel}
  </button>
  <span class="sbi"><Icon name="clock" size={14} />{hu.statusBar.lastRefresh}: —</span>
</footer>

<style>
  .sbar {
    height: 32px;
    flex: none;
    display: flex;
    align-items: center;
    padding: 0 8px;
    background: var(--color-surface);
    border-top: 1px solid var(--color-divider);
    font-size: 12px;
    color: var(--color-neutral-700);
  }
  .sbi {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0 12px;
    height: 100%;
    border-right: 1px solid var(--color-divider);
    background: transparent;
    border-top: 0;
    border-bottom: 0;
    border-left: 0;
    color: inherit;
    font: inherit;
  }
  .sbi:last-child {
    border-right: 0;
  }
  .sbi.push {
    margin-left: auto;
  }
  .sbi.ok {
    color: var(--color-ok-text);
  }
  .sbi.warn {
    color: var(--color-warn-text);
  }
  .sbi.dl {
    color: var(--color-dl-text);
  }
  .clickable {
    cursor: pointer;
  }
  .clickable:hover {
    background: color-mix(in srgb, var(--color-text) 6%, transparent);
  }
</style>
