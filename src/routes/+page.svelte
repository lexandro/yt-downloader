<script lang="ts">
  import { onMount } from "svelte";
  import AppShell from "$lib/components/AppShell.svelte";
  import { storage } from "$lib/state/storage.svelte";
  import { config } from "$lib/state/config.svelte";
  import { libraries } from "$lib/state/libraries.svelte";
  import { environment } from "$lib/state/environment.svelte";
  import { downloads } from "$lib/state/downloads.svelte";
  import { log } from "$lib/state/log.svelte";
  import { applyTheme } from "$lib/theme";

  onMount(() => {
    // Feliratkozás a folyamat-eventekre (letöltési progress + napló) — egyszer.
    void downloads.initEvents();
    void log.initEvents();

    void (async () => {
      // A tárolási mód/adatkönyvtár feloldása, majd config betöltés + fájlfigyelés.
      await storage.init();
      await config.init();
      applyTheme(config.config.global.theme);
      libraries.ensureSelection();
      if (storage.info?.dataDir) void config.startWatching(storage.info.dataDir);
      // A letöltési környezet ellenőrzése — nem blokkoló, a UI közben használható.
      void environment.check();
    })();

    return () => config.stopWatching();
  });
</script>

<AppShell />
