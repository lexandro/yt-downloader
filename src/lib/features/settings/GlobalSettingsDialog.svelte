<script lang="ts">
  import Modal from "$lib/components/Modal.svelte";
  import Icon from "$lib/components/Icon.svelte";
  import { ui } from "$lib/state/ui.svelte";
  import { config } from "$lib/state/config.svelte";
  import { storage } from "$lib/state/storage.svelte";
  import { pickFolder } from "$lib/ipc";
  import { applyTheme } from "$lib/theme";
  import { hu } from "$lib/core/text/hu";
  import type { Theme } from "$lib/core/domain/settings";

  let theme = $state<Theme>(config.config.global.theme);
  let defaultTargetFolder = $state(config.config.global.defaultTargetFolder);
  let defaultProfileId = $state(config.config.global.defaultProfileId);

  const THEMES: { v: Theme; l: string }[] = [
    { v: "light", l: "Világos" },
    { v: "dark", l: "Sötét" },
    { v: "system", l: "Rendszer" },
  ];

  function setTheme(t: Theme): void {
    theme = t;
    applyTheme(t); // azonnali előnézet
  }

  async function browse(): Promise<void> {
    const picked = await pickFolder(defaultTargetFolder || undefined);
    if (picked) defaultTargetFolder = picked;
  }

  async function save(): Promise<void> {
    await config.updateGlobal({ theme, defaultTargetFolder: defaultTargetFolder.trim(), defaultProfileId });
    applyTheme(theme);
    ui.globalSettingsOpen = false;
  }

  function cancel(): void {
    applyTheme(config.config.global.theme); // visszaáll az eredeti témára
    ui.globalSettingsOpen = false;
  }
</script>

<Modal title="Globális beállítások" icon="settings" size="lg" onClose={cancel}>
  <div class="set-sec">Megjelenés</div>
  <div class="setrow">
    <div><div class="lbl">Téma</div></div>
    <div class="seg">
      {#each THEMES as t (t.v)}
        <button class="seg-opt" class:on={theme === t.v} onclick={() => setTheme(t.v)}>{t.l}</button>
      {/each}
    </div>
  </div>

  <div class="set-sec">Alapértelmezések</div>
  <div class="setrow">
    <div><div class="lbl">Alapértelmezett célmappa</div><div class="hint">Új könyvtár létrehozásakor ez az előtöltött mappa.</div></div>
    <div class="row">
      <input class="input mono" bind:value={defaultTargetFolder} placeholder="D:\Letöltések" />
      <button class="btn outline sm" onclick={browse}><Icon name="folder-open" />Tallózás</button>
    </div>
  </div>
  <div class="setrow">
    <div><div class="lbl">Alapértelmezett profil</div></div>
    <select class="input" bind:value={defaultProfileId}>
      {#each config.config.profiles as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
    </select>
  </div>

  <div class="set-sec">Tárolás</div>
  <div class="setrow">
    <div><div class="lbl">Tárolási mód</div></div>
    <div class="storage">
      <span>{storage.info?.mode === "portable" ? hu.storage.portable : hu.storage.installed}</span>
      <button class="btn outline sm" onclick={() => storage.openDir()}>
        <Icon name="folder-open" />{hu.storage.openDataDir}
      </button>
    </div>
  </div>

  {#snippet footer()}
    <button class="btn outline sm" onclick={cancel}>Mégse</button>
    <button class="btn prim sm" onclick={save}><Icon name="check" />Mentés</button>
  {/snippet}
</Modal>

<style>
  .row {
    display: flex;
    gap: 8px;
  }
  .row .input {
    flex: 1;
  }
  .storage {
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 14px;
  }
</style>
