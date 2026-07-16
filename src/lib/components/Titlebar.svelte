<script lang="ts">
  import Icon from "./Icon.svelte";
  import { hu } from "$lib/core/text/hu";
  import { minimizeWindow, toggleMaximizeWindow, closeWindow } from "$lib/ipc";

  function ignore(): void {
    // Az ablakvezérlők hibáját elnyeljük (nem-Tauri környezetben nincs ablak).
  }
</script>

<div class="titlebar" data-tauri-drag-region>
  <span class="tb-title">
    <span class="tb-mark"></span>{hu.appName}
  </span>
  <span class="tb-ctrl">
    <button aria-label="Kis méret" onclick={() => minimizeWindow().catch(ignore)}>
      <Icon name="minus" size={16} />
    </button>
    <button aria-label="Teljes méret" onclick={() => toggleMaximizeWindow().catch(ignore)}>
      <Icon name="square" size={14} />
    </button>
    <button class="close" aria-label="Bezárás" onclick={() => closeWindow().catch(ignore)}>
      <Icon name="x" size={16} />
    </button>
  </span>
</div>

<style>
  .titlebar {
    height: 40px;
    flex: none;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 0 0 12px;
    background: var(--color-surface);
    border-bottom: 1px solid var(--color-divider);
  }
  .tb-title {
    font-size: 12.5px;
    color: var(--color-neutral-700);
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 8px;
    white-space: nowrap;
    pointer-events: none;
  }
  .tb-mark {
    width: 16px;
    height: 16px;
    background: var(--color-accent);
    display: inline-block;
  }
  .tb-ctrl {
    margin-left: auto;
    display: flex;
    height: 100%;
  }
  .tb-ctrl button {
    width: 46px;
    height: 40px;
    border: 0;
    background: transparent;
    display: grid;
    place-items: center;
    color: var(--color-neutral-700);
    cursor: pointer;
  }
  .tb-ctrl button:hover {
    background: color-mix(in srgb, var(--color-text) 8%, transparent);
  }
  .tb-ctrl button.close:hover {
    background: var(--color-accent);
    color: #fff;
  }
</style>
