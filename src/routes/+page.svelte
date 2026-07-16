<script lang="ts">
  import { onMount } from "svelte";
  import AppShell from "$lib/components/AppShell.svelte";
  import { storage } from "$lib/state/storage.svelte";
  import { config } from "$lib/state/config.svelte";
  import { libraries } from "$lib/state/libraries.svelte";

  onMount(() => {
    void (async () => {
      // A tárolási mód/adatkönyvtár feloldása, majd config betöltés + fájlfigyelés.
      await storage.init();
      await config.init();
      libraries.ensureSelection();
      if (storage.info?.dataDir) void config.startWatching(storage.info.dataDir);
    })();

    return () => config.stopWatching();
  });
</script>

<AppShell />
