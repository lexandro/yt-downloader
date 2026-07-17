<script lang="ts">
  // A folyamatréteg tesztpanele: streamelő tesztfolyamat indítása/megszakítása,
  // soronkénti kimenettel. Saját process-esemény kezelése van — ezért külön
  // komponens, az EnvironmentView csak beágyazza.
  import { onMount } from "svelte";
  import Icon from "$lib/components/Icon.svelte";
  import { hu } from "$lib/core/text/hu";
  import { runSelfTest, cancelProcess, onProcessOutput, onProcessExit } from "$lib/ipc";

  let lines = $state<string[]>([]);
  let activeId = $state<number | null>(null);
  let running = $state(false);

  onMount(() => {
    const unlisteners: Array<() => void> = [];
    onProcessOutput((e) => {
      if (e.id === activeId) lines = [...lines, e.line];
    })
      .then((u) => unlisteners.push(u))
      .catch(() => {});
    onProcessExit((e) => {
      if (e.id === activeId) running = false;
    })
      .then((u) => unlisteners.push(u))
      .catch(() => {});
    return () => unlisteners.forEach((u) => u());
  });

  async function runTest(): Promise<void> {
    lines = [];
    running = true;
    try {
      activeId = await runSelfTest();
    } catch {
      running = false;
    }
  }

  async function cancel(): Promise<void> {
    if (activeId !== null) await cancelProcess(activeId).catch(() => {});
  }
</script>

<div class="selftest">
  <div class="st-acts">
    <button class="btn prim sm" onclick={runTest} disabled={running}>
      <Icon name="play" />{hu.env.selfTest}
    </button>
    <button class="btn outline sm" onclick={cancel} disabled={!running}>
      <Icon name="x" />{hu.env.cancel}
    </button>
    {#if running}<span class="st-run"><Icon name="loader" size={14} spin />fut…</span>{/if}
  </div>
  <div class="logbox">
    {#each lines as line, i (i)}{line}
{/each}{#if lines.length === 0}Indítsd el a tesztfolyamatot a streamelés és a megszakítás kipróbálásához.{/if}
  </div>
</div>

<style>
  .selftest {
    margin-top: 8px;
  }
  .st-acts {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 10px;
  }
  .st-run {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 12px;
    color: var(--color-dl-text);
  }
  .logbox {
    background: #201e1d;
    color: #d7d3d3;
    font-family: var(--font-mono);
    font-size: 11.5px;
    line-height: 1.6;
    padding: 12px;
    max-height: 220px;
    overflow: auto;
    white-space: pre-wrap;
  }
</style>
