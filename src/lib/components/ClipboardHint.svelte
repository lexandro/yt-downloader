<script lang="ts">
  // Vágólap-ajánló sáv: másolt URL-nél hozzáadást ajánl a kijelölt URL-listás
  // könyvtárba. Automatikus hozzáadás nincs — minden művelet explicit gombnyomás.
  import Icon from "./Icon.svelte";
  import { clipboard } from "$lib/state/clipboard.svelte";
  import { libraries } from "$lib/state/libraries.svelte";
  import { media } from "$lib/state/media.svelte";

  const urlTarget = $derived(
    libraries.selected?.sourceType === "url-list" ? libraries.selected : null,
  );

  function accept(): void {
    const urls = clipboard.suggestion;
    clipboard.dismiss();
    if (urlTarget && urls) void media.addUrls(urlTarget, urls);
  }
</script>

{#if clipboard.suggestion && urlTarget}
  <div class="cliphint">
    <Icon name="link-2" size={16} />
    <span class="txt">
      URL a vágólapon ({clipboard.suggestion.length} db) — hozzáadod ehhez: <b>{urlTarget.name}</b>?
    </span>
    <button class="btn prim sm" onclick={accept}><Icon name="check" />Hozzáadás</button>
    <button class="btn outline sm" onclick={() => clipboard.dismiss()}>Elvetés</button>
  </div>
{/if}

<style>
  .cliphint {
    flex: none;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 16px;
    font-size: 13px;
    background: color-mix(in srgb, var(--color-accent) 10%, transparent);
    border-bottom: 1px solid var(--color-divider);
  }
  .txt {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
