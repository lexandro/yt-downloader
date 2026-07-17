<script lang="ts">
  import Icon from "$lib/components/Icon.svelte";
  import { downloadStateLabel } from "$lib/core/text/hu";
  import { formatBytes } from "$lib/core/format/bytes";
  import { ui } from "$lib/state/ui.svelte";
  import { libraries } from "$lib/state/libraries.svelte";
  import { downloads } from "$lib/state/downloads.svelte";
  import { media } from "$lib/state/media.svelte";
  import { openExternalUrl } from "$lib/ipc";

  const library = $derived(libraries.selected);
  const item = $derived(
    library && ui.selectedItemOrder !== null
      ? media.itemsFor(library.id).find((i) => i.order === ui.selectedItemOrder) ?? null
      : null,
  );
</script>

<aside class="detail">
  <div class="det-hd">
    Részletek
    <button aria-label="Panel bezárása" onclick={() => ui.toggleDetail()}>
      <Icon name="panel-right-close" size={18} />
    </button>
  </div>
  <div class="det-body">
    {#if item}
      <div class="thumb"><Icon name="play" size={28} />{#if item.duration}<span class="dur">{item.duration}</span>{/if}</div>
      <div class="det-title">{item.title}</div>
      <div class="chips">
        <span class="st {item.state === 'completed' ? 'ok' : item.state === 'failed' ? 'err' : 'wait'}">
          <span class="dot"></span>{downloadStateLabel(item.state)}
        </span>
      </div>

      <div class="kv"><span class="k">Hossz</span><span class="v">{item.duration ?? "—"}</span></div>
      <div class="kv"><span class="k">Formátum</span><span class="v">{item.format ?? "—"}</span></div>
      <div class="kv"><span class="k">Méret</span><span class="v">{item.sizeBytes != null ? formatBytes(item.sizeBytes) : "—"}</span></div>
      {#if item.videoId}<div class="kv"><span class="k">Videó-azonosító</span><span class="v mono">{item.videoId}</span></div>{/if}
      <div class="kv"><span class="k">Forrás URL</span><span class="v mono">{item.url}</span></div>

      {#if item.filename}
        <div class="det-sec">Kimenet</div>
        <div class="kv"><span class="k">Fájlnév</span><span class="v mono">{item.filename}</span></div>
        {#if item.outputPath}<div class="kv"><span class="k">Elérési út</span><span class="v mono">{item.outputPath}</span></div>{/if}
      {/if}

      {#if item.error}
        <div class="det-sec">Hiba</div>
        <div class="errbox">{item.error}</div>
      {/if}

      <div class="acts">
        <button class="btn outline sm" onclick={() => item.outputPath && media.openFile(item)} disabled={!item.outputPath}>
          <Icon name="play" />Fájl megnyitása
        </button>
        <button class="btn outline sm" onclick={() => void openExternalUrl(item.url).catch(() => {})}>
          <Icon name="external-link" />YouTube
        </button>
      </div>
    {:else}
      <div class="empty">Válassz egy tételt a listából a részletekhez.</div>
    {/if}
  </div>
</aside>

<style>
  .detail {
    width: 340px;
    flex: none;
    border-left: 2px solid var(--color-divider);
    background: var(--color-bg);
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .det-hd {
    display: flex;
    align-items: center;
    padding: 12px 16px;
    border-bottom: 1px solid var(--color-divider);
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 13px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--color-neutral-700);
  }
  .det-hd button {
    margin-left: auto;
    border: 0;
    background: transparent;
    color: var(--color-neutral-600);
    cursor: pointer;
    display: grid;
    place-items: center;
    padding: 2px;
  }
  .det-body {
    overflow: auto;
    padding: 16px;
  }
  .thumb {
    width: 100%;
    aspect-ratio: 16/9;
    background: linear-gradient(135deg, #2d2b2b, #605d5d);
    display: grid;
    place-items: center;
    color: #eae9e9;
    position: relative;
  }
  .thumb .dur {
    position: absolute;
    right: 8px;
    bottom: 8px;
    background: rgba(0, 0, 0, 0.75);
    color: #fff;
    font-size: 11px;
    padding: 2px 6px;
  }
  .det-title {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 16px;
    line-height: 1.25;
    margin: 14px 0 8px;
  }
  .chips {
    margin-bottom: 8px;
  }
  .kv {
    display: flex;
    font-size: 12.5px;
    padding: 6px 0;
    border-bottom: 1px solid var(--color-divider);
    gap: 10px;
  }
  .kv .k {
    color: var(--color-neutral-600);
    width: 120px;
    flex: none;
  }
  .kv .v {
    color: var(--color-text);
    flex: 1;
    word-break: break-word;
  }
  .kv .v.mono {
    font-family: var(--font-mono);
    font-size: 11.5px;
  }
  .det-sec {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 10.5px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--color-neutral-500);
    margin: 18px 0 6px;
  }
  .errbox {
    background: var(--color-accent-100);
    color: var(--color-accent-800);
    font-size: 12px;
    padding: 10px;
    word-break: break-word;
  }
  .acts {
    display: flex;
    gap: 8px;
    margin-top: 16px;
  }
  .empty {
    color: var(--color-neutral-500);
    font-size: 13px;
    padding: 24px 8px;
    text-align: center;
  }
</style>
