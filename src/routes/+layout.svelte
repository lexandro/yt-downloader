<script lang="ts">
  // A globális design-token és komponens-stíluslap. Minden más stílus a
  // komponensek scoped <style> blokkjaiban él.
  import "../app.css";

  let { children } = $props();
</script>

{@render children()}
