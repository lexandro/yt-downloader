<script lang="ts">
  import { onMount } from "svelte";
  import AppShell from "$lib/components/AppShell.svelte";
  import { storage } from "$lib/state/storage.svelte";

  onMount(() => {
    // A tárolási mód/adatkönyvtár feloldása a natív oldalon (nem blokkoló).
    void storage.init();
  });
</script>

<AppShell />
