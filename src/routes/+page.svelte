<script lang="ts">
  import { onMount } from "svelte";
  import AppShell from "$lib/components/AppShell.svelte";
  import { storage } from "$lib/state/storage.svelte";
  import { config } from "$lib/state/config.svelte";
  import { libraries } from "$lib/state/libraries.svelte";
  import { environment } from "$lib/state/environment.svelte";
  import { downloads } from "$lib/state/downloads.svelte";
  import { media } from "$lib/state/media.svelte";
  import { log } from "$lib/state/log.svelte";
  import { applyTheme } from "$lib/theme";
  import { hideWindow, launchArgs, notify, onCloseRequested, onScheduledRefresh, onTrayRefresh } from "$lib/ipc";
  import { runScheduledRefresh } from "$lib/state/scheduler.svelte";
  import { update } from "$lib/state/update.svelte";

  // Egyszeri jelzés menetenként, hogy az app a tálcán fut tovább.
  let trayHintShown = false;

  onMount(() => {
    // Feliratkozás a folyamat-eventekre (letöltési progress + napló) — egyszer.
    void downloads.initEvents();
    void log.initEvents();

    const unlisteners: Array<() => void> = [];
    // Bezárás (X / Alt+F4): aktív letöltésnél tálcára rejtés — a letöltés nem szakad meg.
    onCloseRequested(() => {
      if (!downloads.downloading) return false;
      void hideWindow();
      if (config.config.global.notifications && !trayHintShown) {
        trayHintShown = true;
        void notify("A letöltés a háttérben folytatódik", "Az app a tálcaikonról hozható elő, kilépés a tálcamenüből.");
      }
      return true;
    })
      .then((u) => unlisteners.push(u))
      .catch(() => {});
    // Tálcamenü: globális frissítés.
    onTrayRefresh(() => void media.runGlobalRefresh())
      .then((u) => unlisteners.push(u))
      .catch(() => {});
    // Ütemezett indítás futó app mellett (a second instance eseménye).
    onScheduledRefresh(() => void runScheduledRefresh("Task Scheduler"))
      .then((u) => unlisteners.push(u))
      .catch(() => {});

    void (async () => {
      // A tárolási mód/adatkönyvtár feloldása, majd config betöltés + fájlfigyelés.
      await storage.init();
      await config.init();
      applyTheme(config.config.global.theme);
      libraries.ensureSelection();
      if (storage.info?.dataDir) void config.startWatching(storage.info.dataDir);
      // A letöltési környezet ellenőrzése — nem blokkoló, a UI közben használható.
      void environment.check();
      // Ütemezett indításnál (Task Scheduler --scheduled-refresh) automatikus frissítés.
      const args = await launchArgs().catch(() => [] as string[]);
      if (args.includes("--scheduled-refresh")) void runScheduledRefresh("Task Scheduler");
      // App-frissítés keresése induláskor (beállítható; hálózati hiba csendes).
      if (config.config.update.checkOnStartup) void update.check();
    })();

    return () => {
      config.stopWatching();
      unlisteners.forEach((u) => u());
    };
  });
</script>

<AppShell />
