<script lang="ts">
  import { onMount } from "svelte";
  import AppShell from "$lib/components/AppShell.svelte";
  import { storage } from "$lib/state/storage.svelte";
  import { config } from "$lib/state/config.svelte";
  import { libraries } from "$lib/state/libraries.svelte";

  onMount(() => {
    // Konfiguráció betöltése (nem blokkoló), majd az első könyvtár kijelölése.
    void (async () => {
      await config.init();
      libraries.ensureSelection();
    })();
    // A tárolási mód/adatkönyvtár feloldása a natív oldalon.
    void storage.init();
  });
</script>

<AppShell />
