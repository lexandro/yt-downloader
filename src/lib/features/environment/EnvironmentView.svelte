<script lang="ts">
  import Icon from "$lib/components/Icon.svelte";
  import SelfTestPanel from "./SelfTestPanel.svelte";
  import { hu, toolDisplayName } from "$lib/core/text/hu";
  import { environment } from "$lib/state/environment.svelte";
  import { ui } from "$lib/state/ui.svelte";
  import { saveDiagnostics, saveSupportBundle } from "./diagnostics";
  import type { ToolInfo } from "$lib/core/environment/types";

  const report = $derived(environment.report);
  const required = $derived(report ? report.tools.filter((t) => t.required) : []);
  const optional = $derived(report ? report.tools.filter((t) => !t.required) : []);

  function statusIcon(t: ToolInfo): string {
    if (t.found) return "check";
    return t.required ? "triangle-alert" : "minus";
  }
</script>

<div class="main">
  <div class="ehead">
    <button class="btn outline sm" onclick={() => ui.setView("library")}><Icon name="x" />Vissza</button>
    <h2>{hu.env.title}</h2>
    <button class="btn outline sm" onclick={() => (ui.toolsManagerOpen = true)}>
      <Icon name="download-cloud" />{hu.tools.open}
    </button>
    <button class="btn outline sm" onclick={() => void saveDiagnostics()}>
      <Icon name="scroll-text" />{hu.env.saveDiagnostics}
    </button>
    <button class="btn outline sm" onclick={() => void saveSupportBundle()}>
      <Icon name="layers" />{hu.env.saveSupportBundle}
    </button>
    <button class="btn outline sm" onclick={() => environment.check()} disabled={environment.phase === "checking"}>
      <Icon name="refresh-cw" spin={environment.phase === "checking"} />{hu.env.recheck}
    </button>
  </div>

  <div class="ebody">
    {#if environment.phase === "checking"}
      <div class="note"><Icon name="loader" size={16} spin />{hu.env.checking}</div>
    {/if}

    {#snippet toolGroup(title: string, tools: ToolInfo[])}
      <div class="egroup-title">{title}</div>
      <div class="etable">
        {#each tools as t (t.kind)}
          <div class="erow">
            <span class="est {t.found ? 'ok' : t.required ? 'err' : 'neutral'}">
              <Icon name={statusIcon(t)} size={16} />
            </span>
            <span class="ename">{toolDisplayName(t.kind)}</span>
            <span class="estatus">
              {#if t.found}
                {hu.env.found}{#if t.mode === "python-module"} · {hu.env.pythonModule}{/if}
              {:else if t.required}
                {hu.env.missing}
              {:else}
                {hu.env.optionalMissing}
              {/if}
            </span>
            <span class="ever mono">{t.version ?? "—"}</span>
            <span class="epath mono" title={t.path}>{t.path || "—"}</span>
          </div>
        {/each}
      </div>
    {/snippet}

    {#if report}
      {@render toolGroup(hu.env.groupRequired, required)}
      {@render toolGroup(hu.env.groupOptional, optional)}
      <div class="egroup-title">{hu.env.groupPermissions}</div>
      <div class="etable">
        <div class="erow">
          <span class="est {report.dataDirWritable ? 'ok' : 'err'}">
            <Icon name={report.dataDirWritable ? "check" : "triangle-alert"} size={16} />
          </span>
          <span class="ename">{report.dataDirWritable ? hu.env.dataDirWritable : hu.env.dataDirNotWritable}</span>
          <span class="estatus"></span>
          <span class="ever"></span>
          <span class="epath"></span>
        </div>
      </div>
    {/if}

    <div class="egroup-title">Folyamatréteg tesztje</div>
    <SelfTestPanel />
  </div>
</div>

<style>
  .main {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .ehead {
    flex: none;
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 14px 22px;
    border-bottom: 2px solid var(--color-divider);
  }
  .ehead h2 {
    font-size: 22px;
    margin-right: auto;
  }
  .ebody {
    flex: 1;
    overflow: auto;
    padding: 20px 22px;
  }
  .note {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 14px;
    margin-bottom: 16px;
    background: color-mix(in srgb, var(--color-dl) 12%, transparent);
    color: var(--color-dl-text);
    font-size: 13px;
  }
  .egroup-title {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 12px;
    letter-spacing: 0.09em;
    text-transform: uppercase;
    color: var(--color-neutral-500);
    margin: 22px 0 8px;
    padding-bottom: 7px;
    border-bottom: 1px solid var(--color-divider);
  }
  .etable {
    display: flex;
    flex-direction: column;
  }
  .erow {
    display: grid;
    grid-template-columns: 32px 160px 200px 130px 1fr;
    align-items: center;
    gap: 12px;
    padding: 10px 4px;
    border-bottom: 1px solid var(--color-divider);
    font-size: 13.5px;
  }
  .est {
    display: grid;
    place-items: center;
  }
  .est.ok {
    color: var(--color-ok);
  }
  .est.err {
    color: var(--color-accent-800);
  }
  .est.neutral {
    color: var(--color-neutral-500);
  }
  .ename {
    font-weight: 600;
  }
  .estatus {
    color: var(--color-neutral-700);
  }
  .ever,
  .epath {
    color: var(--color-neutral-600);
    font-size: 12px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
