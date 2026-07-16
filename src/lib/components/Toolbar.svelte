<script lang="ts">
  import Icon from "./Icon.svelte";
  import { hu } from "$lib/core/text/hu";
  import { ui, type Scope } from "$lib/state/ui.svelte";
  import { environment } from "$lib/state/environment.svelte";

  // A letöltésindítás a környezetellenőrzés végéig / a hiányzó eszközök pótlásáig tiltott.
  const downloadBlocked = $derived(!environment.canDownload);
  const blockTip = $derived(downloadBlocked ? hu.env.downloadBlocked : "");

  // A műveletgombok tényleges bekötése a 3–6. szakaszban történik (letöltés,
  // könyvtár-CRUD stb.). A hatókör-választó már most valódi állapotot vált.
  const scopes: { value: Scope; label: string }[] = [
    { value: "current", label: hu.scope.current },
    { value: "selected", label: hu.scope.selected },
    { value: "all", label: hu.scope.all },
  ];

  // A többi művelet bekötése a 4. szakaszban (letöltés/keresés).
  const secondary = [
    { icon: "link", label: hu.toolbar.addUrl, gated: false },
    { icon: "search", label: hu.toolbar.findNew, gated: false },
    { icon: "download", label: hu.toolbar.startDownload, gated: true },
    { icon: "pause", label: hu.toolbar.pause, gated: false },
  ];
</script>

<div class="toolbar">
  <button class="btn prim" disabled={downloadBlocked} title={blockTip}>
    <Icon name="refresh-cw" />{hu.toolbar.refreshAndDownload}
  </button>
  <div class="tbsep"></div>
  <button class="btn" onclick={() => (ui.newLibraryOpen = true)}>
    <Icon name="folder-plus" />{hu.toolbar.newLibrary}
  </button>
  {#each secondary as item (item.label)}
    <button class="btn" disabled={item.gated && downloadBlocked} title={item.gated ? blockTip : ""}>
      <Icon name={item.icon} />{item.label}
    </button>
  {/each}
  <div class="tbsep"></div>
  <button class="btn"><Icon name="folder-open" />{hu.toolbar.open}</button>
  <button class="btn"><Icon name="settings" />{hu.toolbar.settings}</button>

  <div class="scope">
    {#each scopes as s (s.value)}
      <button class="scope-opt" class:on={ui.scope === s.value} onclick={() => ui.setScope(s.value)}>
        {s.label}
      </button>
    {/each}
  </div>
</div>

<style>
  .toolbar {
    flex: none;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 9px 12px;
    background: var(--color-bg);
    border-bottom: 2px solid var(--color-divider);
  }
  .tbsep {
    width: 1px;
    align-self: stretch;
    background: var(--color-divider);
    margin: 2px 6px;
  }
  .scope {
    margin-left: auto;
    display: inline-flex;
    border: 1px solid var(--color-divider);
  }
  .scope-opt {
    padding: 8px 13px;
    font-size: 12.5px;
    cursor: pointer;
    color: var(--color-neutral-700);
    background: transparent;
    border: 0;
    border-left: 1px solid var(--color-divider);
  }
  .scope-opt:first-child {
    border-left: 0;
  }
  .scope-opt.on {
    background: var(--color-accent);
    color: #fff;
    font-weight: 600;
  }
</style>
