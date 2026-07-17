<script lang="ts">
  import Modal from "$lib/components/Modal.svelte";
  import Icon from "$lib/components/Icon.svelte";
  import { downloadStateLabel } from "$lib/core/text/hu";
  import { findDuplicateMedia } from "$lib/core/library/duplicates";
  import { orderedLibraries } from "$lib/core/library/library-ops";
  import { config } from "$lib/state/config.svelte";
  import { downloads } from "$lib/state/downloads.svelte";
  import { media } from "$lib/state/media.svelte";
  import { libraries } from "$lib/state/libraries.svelte";
  import { ui } from "$lib/state/ui.svelte";

  // Nyitáskor minden könyvtár hálózatmentes betöltése (cache/forrásfájl), hogy a
  // keresés a nem megnyitott könyvtárakat is lássa — playlist-lekérés NEM indul.
  let primed = $state(false);
  void (async () => {
    for (const lib of orderedLibraries(config.config)) await media.primeFromCache(lib);
    primed = true;
  })();

  const groups = $derived(
    findDuplicateMedia(
      media.byLib,
      Object.fromEntries(config.config.libraries.map((l) => [l.id, l.name])),
    ),
  );

  function jumpTo(libId: string): void {
    ui.duplicatesOpen = false;
    libraries.select(libId);
    ui.setView("library");
  }
</script>

<Modal
  title="Duplikált médiatételek"
  subtitle="Ugyanaz a videó több könyvtárban vagy pozícióban"
  icon="layers"
  onClose={() => (ui.duplicatesOpen = false)}
>
  {#if !primed}
    <div class="empty"><Icon name="loader" size={20} spin />Keresés…</div>
  {:else if groups.length === 0}
    <div class="empty">
      <Icon name="check-check" size={32} />
      <p>Nincs duplikátum — minden médiatétel csak egy helyen szerepel.</p>
    </div>
  {:else}
    {#each groups as g (g.key)}
      <div class="group">
        <div class="gtitle" title={g.key}>{g.title}</div>
        {#each g.entries as e, i (i)}
          <div class="grow">
            <button class="lib" onclick={() => jumpTo(e.libId)}>
              <Icon name="folder" size={14} />{e.libName}
            </button>
            <span class="pos">#{e.order}</span>
            <span class="gstate">{downloadStateLabel(e.state)}</span>
          </div>
        {/each}
      </div>
    {/each}
    <p class="note">{groups.length} duplikált tétel. A könyvtár nevére kattintva odaugorhatsz.</p>
  {/if}
</Modal>

<style>
  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    padding: 40px 20px;
    color: var(--color-neutral-600);
    text-align: center;
  }
  .group {
    padding: 10px 0;
    border-bottom: 1px solid var(--color-divider);
  }
  .gtitle {
    font-weight: 600;
    font-size: 14px;
    margin-bottom: 6px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .grow {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 3px 0 3px 12px;
    font-size: 13px;
  }
  .lib {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    background: transparent;
    border: 0;
    padding: 0;
    font: inherit;
    color: var(--color-accent-700);
    cursor: pointer;
    text-decoration: underline dotted;
  }
  .pos {
    color: var(--color-neutral-600);
    font-variant-numeric: tabular-nums;
  }
  .gstate {
    font-size: 12px;
    color: var(--color-neutral-600);
  }
  .note {
    margin-top: 12px;
    font-size: 12.5px;
    color: var(--color-neutral-600);
  }
</style>
