<script lang="ts">
  import Modal from "$lib/components/Modal.svelte";
  import Icon from "$lib/components/Icon.svelte";
  import { ui } from "$lib/state/ui.svelte";
  import { config } from "$lib/state/config.svelte";
  import { libraries } from "$lib/state/libraries.svelte";
  import { downloads } from "$lib/state/downloads.svelte";
  import { media } from "$lib/state/media.svelte";
  import { effectiveSettings } from "$lib/core/config/effective";
  import { DEFAULT_PROFILE_SETTINGS } from "$lib/core/config/defaults";
  import type { FormatOverride } from "$lib/core/domain/media";
  import type { ContentType } from "$lib/core/domain/profile";

  let { order }: { order: number } = $props();

  const library = libraries.selected;
  const item = library
    ? (media.itemsFor(library.id).find((i) => i.order === order) ?? null)
    : null;

  // A választás az effektív (profil + override) beállításokból indul — innen
  // állítja át a felhasználó, amit egyszeri felülírásként adunk a letöltőnek.
  const eff = library ? effectiveSettings(config.config, library) : DEFAULT_PROFILE_SETTINGS;
  let ov = $state<FormatOverride>({
    contentType: eff.contentType,
    audioFormat: eff.audioFormat,
    audioQuality: eff.audioQuality,
    videoQuality: eff.videoQuality,
  });

  // Feliratok a BasicSettingsFields-szel összhangban (preset-készlet, más kontextus).
  const AUDIO_FORMATS = [
    { v: "mp3", l: "MP3" },
    { v: "m4a", l: "M4A" },
    { v: "opus", l: "Opus" },
    { v: "original", l: "Eredeti hangformátum" },
  ] as const;
  const AUDIO_QUALITY = [
    { v: "best", l: "Legjobb" },
    { v: "high", l: "Kiváló" },
    { v: "good", l: "Jó" },
    { v: "economy", l: "Takarékos" },
  ] as const;
  const VIDEO_QUALITY = [
    { v: "best", l: "Legjobb" },
    { v: "2160", l: "Maximum 2160p" },
    { v: "1440", l: "Maximum 1440p" },
    { v: "1080", l: "Maximum 1080p" },
    { v: "720", l: "Maximum 720p" },
    { v: "480", l: "Maximum 480p" },
    { v: "mp4-compat", l: "Kompatibilis MP4" },
    { v: "small", l: "Kis fájlméret" },
  ] as const;

  function close(): void {
    ui.redownloadOrder = null;
  }

  function start(): void {
    if (library) downloads.forceRedownload(library, order, { ...ov });
    close();
  }
</script>

<Modal title="Újraletöltés más formátumban" subtitle={item?.title} icon="film" onClose={close}>
  <div class="setrow">
    <div><div class="lbl">Tartalomtípus</div></div>
    <div class="seg">
      <button class="seg-opt" class:on={ov.contentType === "audio"} onclick={() => (ov.contentType = "audio" as ContentType)}>Zene / hang</button>
      <button class="seg-opt" class:on={ov.contentType === "video"} onclick={() => (ov.contentType = "video" as ContentType)}>Videó</button>
    </div>
  </div>
  {#if ov.contentType === "audio"}
    <div class="setrow">
      <div><div class="lbl">Hangformátum</div></div>
      <select class="input" bind:value={ov.audioFormat}>
        {#each AUDIO_FORMATS as o (o.v)}<option value={o.v}>{o.l}</option>{/each}
      </select>
    </div>
    <div class="setrow">
      <div><div class="lbl">Minőség</div></div>
      <select class="input" bind:value={ov.audioQuality}>
        {#each AUDIO_QUALITY as o (o.v)}<option value={o.v}>{o.l}</option>{/each}
      </select>
    </div>
  {:else}
    <div class="setrow">
      <div><div class="lbl">Videó minőség</div></div>
      <select class="input" bind:value={ov.videoQuality}>
        {#each VIDEO_QUALITY as o (o.v)}<option value={o.v}>{o.l}</option>{/each}
      </select>
    </div>
  {/if}
  <p class="note">
    A tétel az archívumot kihagyva, a választott formátumban töltődik le újra. A
    beállítás egyszeri — a könyvtár profilját nem módosítja.
  </p>

  {#snippet footer()}
    <button class="btn outline sm" onclick={close}>Mégse</button>
    <button class="btn prim sm" onclick={start}><Icon name="download" />Újraletöltés</button>
  {/snippet}
</Modal>

<style>
  .note {
    margin-top: 14px;
    font-size: 12.5px;
    color: var(--color-neutral-600);
  }
</style>
