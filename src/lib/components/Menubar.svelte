<script lang="ts">
  import { hu } from "$lib/core/text/hu";

  // A menük tényleges lenyíló tartalma a 6. szakaszban kerül be; egyelőre a
  // hagyományos menüsor (nem hamburger) statikus fejléce jelenik meg.
  const items = [
    hu.menu.file,
    hu.menu.library,
    hu.menu.download,
    hu.menu.view,
    hu.menu.tools,
    hu.menu.help,
  ];
</script>

<div class="menubar">
  {#each items as label (label)}
    <span class="mi">{label}</span>
  {/each}
</div>

<style>
  .menubar {
    height: 34px;
    flex: none;
    display: flex;
    align-items: stretch;
    padding: 0 6px;
    background: var(--color-bg);
    border-bottom: 1px solid var(--color-divider);
  }
  .mi {
    display: flex;
    align-items: center;
    padding: 0 12px;
    font-size: 13.5px;
    color: var(--color-neutral-900);
    cursor: default;
  }
  .mi:hover {
    background: color-mix(in srgb, var(--color-text) 7%, transparent);
  }
</style>
