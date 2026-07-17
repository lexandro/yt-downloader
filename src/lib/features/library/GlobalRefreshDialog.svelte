<script lang="ts">
  import { onMount } from "svelte";
  import Modal from "$lib/components/Modal.svelte";
  import Icon from "$lib/components/Icon.svelte";
  import { ui } from "$lib/state/ui.svelte";
  import { downloads } from "$lib/state/downloads.svelte";
  import { media } from "$lib/state/media.svelte";
  import { environment } from "$lib/state/environment.svelte";

  // A modál megnyitásakor lefuttatjuk a globális frissítést (ha még nincs eredmény).
  onMount(() => {
    if (!media.refreshSummary && !media.refreshing) void media.runGlobalRefresh();
  });

  const summary = $derived(media.refreshSummary ?? []);
  const totalNew = $derived(summary.reduce((n, s) => n + s.newCount, 0));
  const upToDate = $derived(summary.filter((s) => s.newCount === 0 && !s.error).length);
  const errored = $derived(summary.filter((s) => s.error).length);

  function downloadAll(): void {
    downloads.downloadAllNew();
    ui.globalRefreshOpen = false;
  }
</script>

<Modal
  title="Globális frissítés"
  subtitle="Minden könyvtár új elemeinek áttekintése"
  icon="refresh-cw"
  size="lg"
  onClose={() => (ui.globalRefreshOpen = false)}
>
  {#if media.refreshing}
    <div class="loading"><Icon name="loader" size={18} spin />A könyvtárak frissítése folyamatban…</div>
  {/if}

  <div class="stats">
    <div class="stat"><span class="v">{summary.length}</span><span class="k">Ellenőrzött könyvtár</span></div>
    <div class="stat"><span class="v accent">{totalNew}</span><span class="k">Új elem</span></div>
    <div class="stat"><span class="v ok">{upToDate}</span><span class="k">Naprakész</span></div>
    <div class="stat"><span class="v err">{errored}</span><span class="k">Hibás</span></div>
  </div>

  <div class="rows">
    {#each summary as s (s.id)}
      <div class="row">
        <Icon name={s.error ? "triangle-alert" : s.newCount > 0 ? "sparkles" : "check"} size={16} />
        <span class="name">{s.name}</span>
        {#if s.newCount > 0}
          <span class="badge">{s.newCount} új</span>
        {:else if s.error}
          <span class="tag-err">hiba</span>
        {:else}
          <span class="ok-txt">naprakész</span>
        {/if}
      </div>
    {/each}
  </div>

  {#snippet footer()}
    <span class="info">{totalNew} új elem letöltésre kész</span>
    <button class="btn outline sm" onclick={() => (ui.globalRefreshOpen = false)}>Bezárás</button>
    <button
      class="btn prim sm"
      disabled={totalNew === 0 || !environment.canDownload || media.refreshing}
      onclick={downloadAll}
    >
      <Icon name="download" />Mind letöltése
    </button>
  {/snippet}
</Modal>

<style>
  .loading {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 14px;
    margin-bottom: 14px;
    background: color-mix(in srgb, var(--color-dl) 12%, transparent);
    color: var(--color-dl-text);
    font-size: 13px;
  }
  .stats {
    display: flex;
    border: 1px solid var(--color-divider);
    margin-bottom: 16px;
  }
  .stat {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 14px 16px;
    border-left: 1px solid var(--color-divider);
  }
  .stat:first-child {
    border-left: 0;
  }
  .stat .v {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 26px;
    line-height: 1;
  }
  .stat .v.accent {
    color: var(--color-accent);
  }
  .stat .v.ok {
    color: var(--color-ok-text);
  }
  .stat .v.err {
    color: var(--color-accent-800);
  }
  .stat .k {
    font-size: 12px;
    color: var(--color-neutral-600);
  }
  .rows {
    display: flex;
    flex-direction: column;
    border: 1px solid var(--color-divider);
  }
  .row {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 12px;
    border-bottom: 1px solid var(--color-divider);
    font-size: 13.5px;
  }
  .row:last-child {
    border-bottom: 0;
  }
  .name {
    flex: 1;
    font-weight: 600;
  }
  .badge {
    background: var(--color-accent);
    color: #fff;
    font-size: 11px;
    font-weight: 700;
    padding: 2px 8px;
  }
  .ok-txt {
    color: var(--color-ok-text);
    font-size: 12px;
  }
  .tag-err {
    color: var(--color-accent-800);
    font-size: 12px;
  }
  .info {
    margin-right: auto;
    font-size: 12px;
    color: var(--color-neutral-600);
  }
</style>
