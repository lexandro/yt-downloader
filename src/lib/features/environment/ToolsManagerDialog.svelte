<script lang="ts">
  import Modal from "$lib/components/Modal.svelte";
  import Icon from "$lib/components/Icon.svelte";
  import { hu, toolDisplayName } from "$lib/core/text/hu";
  import { managed } from "$lib/state/managed.svelte";
  import { ui } from "$lib/state/ui.svelte";
  import { confirmDialog } from "$lib/ipc";

  // Nyitáskor friss állapot + progress-események.
  void managed.initEvents();
  void managed.load();

  const PHASE_LABELS: Record<string, string> = {
    resolve: "Verzió lekérése…",
    download: "Letöltés…",
    verify: "Checksum-ellenőrzés…",
    probe: "Működési próba…",
    activate: "Aktiválás…",
    done: "",
  };

  function phaseLabel(kind: string): string {
    const p = managed.progress[kind];
    if (!p || !managed.busy[kind]) return "";
    const base = PHASE_LABELS[p.phase] ?? p.phase;
    return p.phase === "download" && p.pct != null ? `${base} ${p.pct}%` : base;
  }

  /** Van-e ismert, az aktívtól eltérő legfrissebb verzió (frissítés ajánlott). */
  function updateAvailable(kind: string, current: string | null): boolean {
    const latest = managed.latest[kind];
    return !!latest && latest !== current;
  }

  async function removeVersion(kind: string, version: string): Promise<void> {
    if (await confirmDialog(hu.tools.removeConfirm, hu.tools.removeTitle)) {
      await managed.remove(kind, version);
    }
  }
</script>

<Modal
  title={hu.tools.title}
  subtitle={hu.tools.subtitle}
  icon="download-cloud"
  onClose={() => (ui.toolsManagerOpen = false)}
>
  {#each managed.status as tool (tool.kind)}
    <div class="tool">
      <div class="thead">
        <span class="tname">{toolDisplayName(tool.kind)}</span>
        {#if tool.current}
          <span class="st ok"><span class="dot"></span>{hu.tools.active}: {tool.current}</span>
        {:else}
          <span class="st skip"><span class="dot"></span>{hu.tools.notInstalled}</span>
        {/if}
        <span class="spacer"></span>
        {#if managed.busy[tool.kind]}
          <span class="phase"><Icon name="loader" size={14} spin />{phaseLabel(tool.kind)}</span>
        {:else}
          {#if managed.latest[tool.kind] && !updateAvailable(tool.kind, tool.current)}
            <span class="uptodate"><Icon name="check" size={14} />{hu.tools.upToDate}</span>
          {/if}
          <button class="btn outline sm" onclick={() => void managed.checkLatest(tool.kind)}>
            <Icon name="search-check" />{hu.tools.checkLatest}
          </button>
          {#if updateAvailable(tool.kind, tool.current)}
            <button class="btn prim sm" onclick={() => void managed.install(tool.kind)}>
              <Icon name="download" />{tool.current ? hu.tools.update : hu.tools.install}
              {managed.latest[tool.kind]}
            </button>
          {:else if !tool.current && !managed.latest[tool.kind]}
            <button class="btn prim sm" onclick={() => void managed.install(tool.kind)}>
              <Icon name="download" />{hu.tools.install}
            </button>
          {/if}
        {/if}
      </div>
      {#if tool.versions.length > 0}
        <div class="versions">
          <div class="vtitle">{hu.tools.installedVersions}</div>
          {#each tool.versions as v (v)}
            <div class="vrow">
              <span class="vname" class:cur={v === tool.current}>{v}</span>
              {#if v === tool.current}
                <span class="vcur">{hu.tools.active}</span>
              {:else}
                <button
                  class="btn outline sm"
                  disabled={managed.busy[tool.kind]}
                  onclick={() => void managed.activate(tool.kind, v)}
                >{hu.tools.activate}</button>
                <button
                  class="btn outline sm"
                  disabled={managed.busy[tool.kind]}
                  onclick={() => void removeVersion(tool.kind, v)}
                >{hu.tools.removeVersion}</button>
              {/if}
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {/each}
  <p class="note">{hu.tools.note}</p>
</Modal>

<style>
  .tool {
    padding: 12px 0;
    border-bottom: 1px solid var(--color-divider);
  }
  .thead {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .tname {
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 15px;
    min-width: 90px;
  }
  .spacer {
    flex: 1;
  }
  .phase {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 12.5px;
    color: var(--color-neutral-700);
  }
  .uptodate {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12.5px;
    color: var(--color-neutral-600);
  }
  .versions {
    margin-top: 10px;
    padding-left: 12px;
  }
  .vtitle {
    font-size: 10.5px;
    font-family: var(--font-heading);
    font-weight: 700;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: var(--color-neutral-600);
    margin-bottom: 4px;
  }
  .vrow {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 3px 0;
    font-size: 13px;
  }
  .vname {
    font-variant-numeric: tabular-nums;
    min-width: 120px;
    color: var(--color-neutral-700);
  }
  .vname.cur {
    color: var(--color-text);
    font-weight: 600;
  }
  .vcur {
    font-size: 11.5px;
    color: var(--color-accent-700);
  }
  .note {
    margin-top: 14px;
    font-size: 12.5px;
    color: var(--color-neutral-600);
  }
</style>
