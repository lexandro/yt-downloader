<script lang="ts">
  import Modal from "$lib/components/Modal.svelte";
  import Icon from "$lib/components/Icon.svelte";
  import { ui } from "$lib/state/ui.svelte";
  import { config } from "$lib/state/config.svelte";
  import { storage } from "$lib/state/storage.svelte";
  import { pickFolder, scheduledTaskExists, scheduledTaskSet, scheduledTaskRemove, messageDialog } from "$lib/ipc";
  import { applyTheme } from "$lib/theme";
  import { hu } from "$lib/core/text/hu";
  import type { Theme } from "$lib/core/domain/settings";

  let theme = $state<Theme>(config.config.global.theme);
  let defaultTargetFolder = $state(config.config.global.defaultTargetFolder);
  let defaultProfileId = $state(config.config.global.defaultProfileId);
  let concurrentDownloads = $state(config.config.global.concurrentDownloads);
  let maxPerLibraryDownloads = $state(config.config.global.maxPerLibraryDownloads);
  let autoRetryFailed = $state(config.config.global.autoRetryFailed);
  let notifications = $state(config.config.global.notifications);
  let watchClipboard = $state(config.config.global.watchClipboard);
  let autoRefreshMinutes = $state(config.config.global.autoRefreshMinutes);
  let autoRefreshDownload = $state(config.config.global.autoRefreshDownload);

  // Task Scheduler állapot: az igazságforrás a feladat léte (nem a config).
  let taskExists = $state(false);
  let taskTime = $state("06:00");
  void scheduledTaskExists().then((v) => (taskExists = v)).catch(() => {});

  async function toggleTask(): Promise<void> {
    try {
      if (taskExists) {
        await scheduledTaskRemove();
        taskExists = false;
      } else {
        await scheduledTaskSet(taskTime);
        taskExists = true;
      }
    } catch (e) {
      await messageDialog(String(e), "Ütemezett feladat");
    }
  }

  async function retimeTask(): Promise<void> {
    if (!taskExists) return;
    try {
      await scheduledTaskSet(taskTime);
    } catch (e) {
      await messageDialog(String(e), "Ütemezett feladat");
    }
  }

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
    // A kiürített type=number input null/NaN lehet — clamp, hogy sose kerüljön rossz érték a TOML-be.
    const concurrency = Math.max(1, Math.min(8, Math.trunc(Number(concurrentDownloads) || 1)));
    const perLib = Math.max(0, Math.min(8, Math.trunc(Number(maxPerLibraryDownloads) || 0)));
    const autoRetry = Math.max(0, Math.min(10, Math.trunc(Number(autoRetryFailed) || 0)));
    await config.updateGlobal({
      theme,
      defaultTargetFolder: defaultTargetFolder.trim(),
      defaultProfileId,
      concurrentDownloads: concurrency,
      maxPerLibraryDownloads: perLib,
      autoRetryFailed: autoRetry,
      notifications,
      watchClipboard,
      autoRefreshMinutes: Math.max(0, Math.min(1440, Math.trunc(Number(autoRefreshMinutes) || 0))),
      autoRefreshDownload,
    });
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

  <div class="set-sec">Letöltés</div>
  <div class="setrow">
    <div><div class="lbl">Párhuzamos letöltések</div><div class="hint">Egyszerre ennyi tétel tölthet. 1 = egymás után, sorban.</div></div>
    <input class="input" type="number" min="1" max="8" bind:value={concurrentDownloads} style="max-width:120px" />
  </div>
  <div class="setrow">
    <div><div class="lbl">Könyvtárankénti korlát</div><div class="hint">Egy könyvtárból egyszerre ennyi tétel tölthet. 0 = nincs külön korlát.</div></div>
    <input class="input" type="number" min="0" max="8" bind:value={maxPerLibraryDownloads} style="max-width:120px" />
  </div>
  <div class="setrow">
    <div><div class="lbl">Sikertelenek automatikus újrapróbálása</div><div class="hint">Hibás letöltés ennyiszer próbálkozik újra. 0 = nincs auto-retry.</div></div>
    <input class="input" type="number" min="0" max="10" bind:value={autoRetryFailed} style="max-width:120px" />
  </div>
  <div class="setrow">
    <div><div class="lbl">Windows-értesítések</div><div class="hint">Értesítés a letöltési sor befejeződéséről és a tálcára rejtésről.</div></div>
    <button class="sw" class:on={notifications} aria-pressed={notifications} aria-label="Windows-értesítések" onclick={() => (notifications = !notifications)}></button>
  </div>
  <div class="setrow">
    <div><div class="lbl">Vágólap-figyelés</div><div class="hint">Másolt URL-nél hozzáadás-ajánló jelenik meg. Semmi nem kerül a listába automatikusan.</div></div>
    <button class="sw" class:on={watchClipboard} aria-pressed={watchClipboard} aria-label="Vágólap-figyelés" onclick={() => (watchClipboard = !watchClipboard)}></button>
  </div>

  <div class="set-sec">Ütemezett frissítés</div>
  <div class="setrow">
    <div><div class="lbl">Időzített frissítés (perc)</div><div class="hint">Az app futása alatt ennyi percenként frissíti az összes könyvtárat. 0 = kikapcsolva.</div></div>
    <input class="input" type="number" min="0" max="1440" bind:value={autoRefreshMinutes} style="max-width:120px" />
  </div>
  <div class="setrow">
    <div><div class="lbl">Új elemek automatikus letöltése</div><div class="hint">Időzített/ütemezett frissítésnél az új elemek le is töltődnek.</div></div>
    <button class="sw" class:on={autoRefreshDownload} aria-pressed={autoRefreshDownload} aria-label="Új elemek automatikus letöltése" onclick={() => (autoRefreshDownload = !autoRefreshDownload)}></button>
  </div>
  <div class="setrow">
    <div><div class="lbl">Napi frissítés (Windows Feladatütemező)</div><div class="hint">Az appot naponta a megadott időben elindítja és frissít — akkor is, ha épp nem fut. Azonnal érvényes (nem a Mentés menti).</div></div>
    <div class="row">
      <input class="input" type="time" bind:value={taskTime} onchange={retimeTask} style="max-width:120px" />
      <button class="btn outline sm" onclick={toggleTask}>
        {taskExists ? "Kikapcsolás" : "Bekapcsolás"}
      </button>
      {#if taskExists}<span class="taskon">Aktív</span>{/if}
    </div>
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
  .taskon {
    align-self: center;
    font-size: 12px;
    color: var(--color-accent-700);
    font-weight: 600;
  }
</style>
