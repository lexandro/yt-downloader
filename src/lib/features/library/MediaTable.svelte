<script lang="ts">
  import { downloadStateLabel } from "$lib/core/text/hu";
  import { formatBytes } from "$lib/core/format/bytes";
  import { ui } from "$lib/state/ui.svelte";
  import type { MediaItem, DownloadState } from "$lib/core/domain/media";

  let {
    items,
    draggable = false,
    onReorder,
  }: {
    items: MediaItem[];
    draggable?: boolean;
    onReorder?: (from: number, to: number) => void;
  } = $props();

  // Húzott sor tömb-indexe és az épp fölé húzott céloszlop (vizuális jelöléshez).
  let dragFrom = $state<number | null>(null);
  let dragOver = $state<number | null>(null);

  function onDrop(to: number): void {
    if (dragFrom !== null && dragFrom !== to) onReorder?.(dragFrom, to);
    dragFrom = null;
    dragOver = null;
  }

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
    missing: "warn",
  };

  const ACTIVE: DownloadState[] = ["downloading", "postProcessing", "writingMetadata", "resolving"];
  const POST: DownloadState[] = ["postProcessing", "writingMetadata"];

  function barClass(state: DownloadState): string {
    if (POST.includes(state)) return "purple";
    if (state === "completed") return "";
    return "blue";
  }

  function openMenu(e: MouseEvent, order: number): void {
    e.preventDefault();
    ui.mediaMenu = { x: e.clientX, y: e.clientY, order };
  }
</script>

<table class="dtable">
  <thead>
    <tr>
      <th class="cnum">#</th>
      <th style="width:180px">Állapot</th>
      <th>Cím</th>
      <th>Hossz</th>
      <th>Formátum</th>
      <th style="width:170px">Folyamat</th>
      <th>Méret</th>
    </tr>
  </thead>
  <tbody>
    {#each items as item, i (item.order)}
      <tr
        class:sel={ui.selectedItemOrder === item.order}
        class:dragover={dragOver === i}
        class:draggable
        draggable={draggable}
        onclick={() => (ui.selectedItemOrder = item.order)}
        oncontextmenu={(e) => openMenu(e, item.order)}
        ondragstart={() => (dragFrom = i)}
        ondragover={(e) => {
          if (draggable && dragFrom !== null) {
            e.preventDefault();
            dragOver = i;
          }
        }}
        ondrop={(e) => {
          e.preventDefault();
          onDrop(i);
        }}
        ondragend={() => {
          dragFrom = null;
          dragOver = null;
        }}
      >
        <td class="cnum">{String(item.order).padStart(2, "0")}</td>
        <td>
          {#if item.state === "failed"}
            <button
              class="st err as-btn"
              title={item.error}
              onclick={() => ui.setView("log")}
            ><span class="dot"></span>{downloadStateLabel(item.state)}</button>
          {:else}
            <span class="st {STATE_CLASS[item.state]}"
              ><span class="dot"></span>{downloadStateLabel(item.state)}</span
            >
          {/if}
        </td>
        <td class="ctitle" title={item.title}>{item.title}</td>
        <td class="cdim">{item.duration ?? "—"}</td>
        <td class="cdim">{item.format ?? "—"}</td>
        <td>
          {#if ACTIVE.includes(item.state)}
            <div class="rowprog">
              <div class="bar">
                <i class={barClass(item.state)} style="width:{POST.includes(item.state) ? 100 : (item.progress ?? 0)}%"></i>
              </div>
              <span class="pct">{POST.includes(item.state) ? "…" : `${Math.round(item.progress ?? 0)}%`}</span>
            </div>
          {:else if item.speed}
            <span class="cdim">{item.speed}</span>
          {:else}
            <span class="cdim">—</span>
          {/if}
        </td>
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
  .dtable tbody tr {
    cursor: pointer;
  }
  .dtable tbody tr.draggable .cnum {
    cursor: grab;
  }
  .dtable tbody tr.dragover td {
    border-top: 2px solid var(--color-accent);
  }
  .dtable tbody tr:hover {
    background: color-mix(in srgb, var(--color-text) 4%, transparent);
  }
  .dtable tbody tr.sel {
    background: color-mix(in srgb, var(--color-accent) 9%, transparent);
  }
  .dtable tbody tr.sel:hover {
    background: color-mix(in srgb, var(--color-accent) 13%, transparent);
  }
  .cnum {
    color: var(--color-neutral-500);
    font-variant-numeric: tabular-nums;
    width: 38px;
  }
  .ctitle {
    font-weight: 600;
    color: var(--color-text);
    max-width: 380px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cdim {
    color: var(--color-neutral-600);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .as-btn {
    background: transparent;
    border: 0;
    cursor: pointer;
    font: inherit;
    padding: 0;
    text-decoration: underline dotted;
  }
  .rowprog {
    display: flex;
    align-items: center;
    gap: 9px;
    min-width: 140px;
  }
  .bar {
    flex: 1;
    height: 6px;
    background: var(--color-neutral-300);
    overflow: hidden;
  }
  .bar i {
    display: block;
    height: 100%;
    background: var(--color-accent);
  }
  .bar i.blue {
    background: var(--color-dl);
  }
  .bar i.purple {
    background: var(--color-post);
  }
  .pct {
    font-size: 11.5px;
    color: var(--color-neutral-700);
    font-variant-numeric: tabular-nums;
    width: 34px;
    text-align: right;
  }
</style>
