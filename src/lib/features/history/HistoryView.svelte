<script lang="ts">
  import Icon from "$lib/components/Icon.svelte";
  import { hu, downloadStateLabel } from "$lib/core/text/hu";
  import { formatBytes } from "$lib/core/format/bytes";
  import type { HistoryOutcome } from "$lib/core/history/history";
  import { history } from "$lib/state/history.svelte";
  import { ui } from "$lib/state/ui.svelte";
  import { confirmDialog, openPath } from "$lib/ipc";

  let filter = $state<HistoryOutcome | "all">("all");
  let search = $state("");

  // Nézet-nyitáskor mindig frissen a lemezről (a bejegyzéseket a letöltő írja).
  void history.load();

  const filters: { value: HistoryOutcome | "all"; label: string }[] = [
    { value: "all", label: hu.history.filterAll },
    { value: "completed", label: downloadStateLabel("completed") },
    { value: "failed", label: downloadStateLabel("failed") },
    { value: "cancelled", label: downloadStateLabel("cancelled") },
  ];

  // Kimenet → globális státusz-chip osztály (összhangban a médiatáblával).
  const CHIP: Record<HistoryOutcome, string> = { completed: "ok", failed: "err", cancelled: "err" };

  const visible = $derived(
    history.entries.filter((e) => {
      if (filter !== "all" && e.outcome !== filter) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return [e.title, e.libName, e.url].some((s) => s.toLowerCase().includes(q));
    }),
  );

  function fmtTime(at: string): string {
    const d = new Date(at);
    return Number.isNaN(d.getTime()) ? at : d.toLocaleString("hu-HU");
  }

  async function clearAll(): Promise<void> {
    if (await confirmDialog(hu.history.clearConfirm, hu.history.clearTitle)) {
      await history.clear();
    }
  }
</script>

<div class="main">
  <div class="hhead">
    <button class="btn outline sm" onclick={() => ui.setView("library")}><Icon name="x" />Vissza</button>
    <h2>{hu.history.title}</h2>
    <div class="seg">
      {#each filters as f (f.value)}
        <button class="seg-opt" class:on={filter === f.value} onclick={() => (filter = f.value)}>{f.label}</button>
      {/each}
    </div>
    <input class="hsearch" type="search" placeholder={hu.history.searchPlaceholder} bind:value={search} />
    <button class="btn outline sm" onclick={() => history.load()}><Icon name="refresh-cw" />{hu.history.refresh}</button>
    <button class="btn outline sm" disabled={history.entries.length === 0} onclick={clearAll}>
      <Icon name="x" />{hu.history.clear}
    </button>
  </div>

  <div class="scroll">
    {#if visible.length === 0}
      <div class="empty">
        <Icon name="history" size={40} />
        <p>{hu.history.empty}</p>
      </div>
    {:else}
      <table class="htable">
        <thead>
          <tr>
            <th style="width:150px">{hu.history.colTime}</th>
            <th style="width:150px">{hu.history.colOutcome}</th>
            <th>{hu.history.colTitle}</th>
            <th>{hu.history.colLibrary}</th>
            <th>{hu.history.colFormat}</th>
            <th>{hu.history.colSize}</th>
            <th style="width:44px"></th>
          </tr>
        </thead>
        <tbody>
          {#each visible as e, i (i)}
            <tr>
              <td class="cdim">{fmtTime(e.at)}</td>
              <td>
                <span class="st {CHIP[e.outcome]}" title={e.error}
                  ><span class="dot"></span>{downloadStateLabel(e.outcome)}</span
                >
              </td>
              <td class="ctitle" title={e.error ? `${e.title} — ${e.error}` : e.title}>{e.title}</td>
              <td class="cdim">{e.libName}</td>
              <td class="cdim">{e.format ?? "—"}</td>
              <td class="cdim">{e.sizeBytes != null ? formatBytes(e.sizeBytes) : "—"}</td>
              <td>
                {#if e.outcome === "completed" && e.outputPath}
                  <button
                    class="iconbtn"
                    title={hu.history.openFile}
                    onclick={() => void openPath(e.outputPath ?? "").catch(() => {})}
                  ><Icon name="play" size={15} /></button>
                {/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}
  </div>

  <div class="hfoot">{visible.length} / {history.entries.length} {hu.history.entries}</div>
</div>

<style>
  .main {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .hhead {
    flex: none;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 14px 22px;
    border-bottom: 2px solid var(--color-divider);
  }
  .hhead h2 {
    font-size: 22px;
  }
  .hsearch {
    margin-left: auto;
    width: 240px;
    padding: 7px 10px;
    font: inherit;
    font-size: 13px;
    color: var(--color-text);
    background: var(--color-surface);
    border: 1px solid var(--color-neutral-400);
  }
  .hsearch:focus {
    outline: 2px solid var(--color-accent);
    outline-offset: -1px;
  }
  .scroll {
    flex: 1;
    overflow: auto;
  }
  .htable {
    width: 100%;
    border-collapse: collapse;
    font-size: 13.5px;
  }
  .htable th {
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
  .htable td {
    padding: 9px 12px;
    border-bottom: 1px solid var(--color-divider);
    vertical-align: middle;
  }
  .htable tbody tr:hover {
    background: color-mix(in srgb, var(--color-text) 4%, transparent);
  }
  .ctitle {
    font-weight: 600;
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
  .iconbtn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 26px;
    background: transparent;
    border: 1px solid var(--color-neutral-400);
    color: var(--color-neutral-700);
    cursor: pointer;
  }
  .iconbtn:hover {
    border-color: var(--color-accent);
    color: var(--color-accent);
  }
  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding: 64px 24px;
    color: var(--color-neutral-600);
    text-align: center;
  }
  .hfoot {
    flex: none;
    padding: 6px 16px;
    font-size: 12px;
    color: var(--color-neutral-600);
    border-top: 1px solid var(--color-divider);
  }
</style>
