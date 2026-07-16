<script lang="ts">
  import { downloadStateLabel } from "$lib/core/text/hu";
  import { formatBytes } from "$lib/core/format/bytes";
  import type { MediaItem } from "$lib/core/domain/media";
  import type { DownloadState } from "$lib/core/domain/media";

  let { items }: { items: MediaItem[] } = $props();

  // Állapot → sorstílus-osztály (a szín mellé a .st .dot pötty is jelöl).
  const STATE_CLASS: Record<DownloadState, string> = {
    pending: "wait",
    resolving: "wait",
    queued: "wait",
    downloading: "dl",
    postProcessing: "post",
    writingMetadata: "post",
    completed: "ok",
    skipped: "skip",
    failed: "err",
    cancelled: "err",
  };
</script>

<table class="dtable">
  <thead>
    <tr>
      <th class="cnum">#</th>
      <th style="width:150px">Állapot</th>
      <th>Cím</th>
      <th>Hossz</th>
      <th>Formátum</th>
      <th>Minőség</th>
      <th>Fájlnév</th>
      <th>Méret</th>
    </tr>
  </thead>
  <tbody>
    {#each items as item (item.order)}
      <tr>
        <td class="cnum">{String(item.order).padStart(2, "0")}</td>
        <td>
          <span class="st {STATE_CLASS[item.state]}"><span class="dot"></span>{downloadStateLabel(item.state)}</span>
        </td>
        <td class="ctitle">{item.title}</td>
        <td class="cdim">{item.duration ?? "—"}</td>
        <td class="cdim">{item.format ?? "—"}</td>
        <td class="cdim">{item.quality ?? "—"}</td>
        <td class="cmono">{item.filename ?? "—"}</td>
        <td class="cdim">{item.sizeBytes != null ? formatBytes(item.sizeBytes) : "—"}</td>
      </tr>
    {/each}
  </tbody>
</table>

<style>
  .dtable {
    width: 100%;
    border-collapse: collapse;
    font-size: 13.5px;
  }
  .dtable th {
    position: sticky;
    top: 0;
    background: var(--color-surface);
    text-align: left;
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 10.5px;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: var(--color-neutral-700);
    padding: 9px 12px;
    border-bottom: 2px solid var(--color-divider);
    white-space: nowrap;
    z-index: 1;
  }
  .dtable td {
    padding: 9px 12px;
    border-bottom: 1px solid var(--color-divider);
    vertical-align: middle;
  }
  .dtable tbody tr:hover {
    background: color-mix(in srgb, var(--color-text) 4%, transparent);
  }
  .cnum {
    color: var(--color-neutral-500);
    font-variant-numeric: tabular-nums;
    width: 38px;
  }
  .ctitle {
    font-weight: 600;
    color: var(--color-text);
    max-width: 340px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cdim {
    color: var(--color-neutral-600);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .cmono {
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--color-neutral-700);
    max-width: 220px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
