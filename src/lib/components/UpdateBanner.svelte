<script lang="ts">
  // Frissítés-banner: új verzió jelzése, telepítés progress-szel (telepített mód)
  // vagy letöltési oldal (portable). Az állapotot teljes egészében az update store adja.
  import Icon from "./Icon.svelte";
  import { formatBytes } from "$lib/core/format/bytes";
  import { update } from "$lib/state/update.svelte";
</script>

{#if update.available && !update.dismissed}
  <div class="updatebar">
    <Icon name="sparkles" size={16} />
    <span class="txt">
      Új verzió érhető el: <b>{update.available.version}</b>{update.available.notes ? ` — ${update.available.notes}` : ""}
    </span>
    {#if update.installing}
      <span class="prog">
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

<style>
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
  .txt {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .prog {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 12.5px;
    color: var(--color-neutral-700);
    font-variant-numeric: tabular-nums;
  }
</style>
