<script lang="ts">
  import Modal from "$lib/components/Modal.svelte";
  import Icon from "$lib/components/Icon.svelte";
  import AdvancedSettingsFields from "./AdvancedSettingsFields.svelte";
  import { ui } from "$lib/state/ui.svelte";
  import { config } from "$lib/state/config.svelte";
  import { pickFolder } from "$lib/ipc";
  import { effectiveSettings } from "$lib/core/config/effective";
  import { diffSettings } from "$lib/core/config/overrides";
  import { normalizeOverrides } from "$lib/core/config/normalize-profile";
  import { DEFAULT_PROFILE_SETTINGS } from "$lib/core/config/defaults";
  import { hasAdvancedSettings } from "$lib/core/config/advanced-keys";
  import { filenamePreview } from "$lib/core/naming/preview";
  import type { ProfileSettings, ContentType } from "$lib/core/domain/profile";

  let { libId }: { libId: string } = $props();

  const library = config.config.libraries.find((l) => l.id === libId);

  // A szerkesztett beállítások az effektív (profil + override) értékből indulnak.
  let s = $state<ProfileSettings>(
    library ? { ...effectiveSettings(config.config, library) } : { ...DEFAULT_PROFILE_SETTINGS },
  );
  let name = $state(library?.name ?? "");
  let targetFolder = $state(library?.targetFolder ?? "");
  let profileId = $state(library?.profileId ?? "music-collection");
  let busy = $state(false);
  // Már testreszabott haladó beállításnál nyitva indul, hogy látható legyen.
  let showAdvanced = $state(hasAdvancedSettings(s));

  const preview = $derived(filenamePreview(s));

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
  const FILENAME_STYLES = [
    { v: "title", l: "Csak cím" },
    { v: "index-title", l: "Sorszám és cím" },
    { v: "artist-title", l: "Előadó és cím" },
    { v: "playlist-title", l: "Playlist-sorszám és cím" },
    { v: "custom", l: "Egyedi sablon" },
  ] as const;

  async function browse(): Promise<void> {
    const picked = await pickFolder(targetFolder || undefined);
    if (picked) targetFolder = picked;
  }

  async function save(): Promise<void> {
    if (busy) return;
    busy = true;
    try {
      const base =
        config.config.profiles.find((p) => p.id === profileId)?.settings ?? DEFAULT_PROFILE_SETTINGS;
      await config.updateLibrary(libId, {
        name: name.trim() || (library?.name ?? "Könyvtár"),
        targetFolder: targetFolder.trim(),
        profileId,
        // normalizeOverrides visszakényszeríti az érvénytelen mezőket (pl. a kiürített
        // szám-input null-ját) — így sose kerül null/rossz típus a szerializálásba.
        overrides: normalizeOverrides(diffSettings(s, base)),
      });
      ui.settingsLib = null;
    } finally {
      busy = false;
    }
  }
</script>

<Modal
  title="Könyvtár beállításai"
  subtitle={library?.name}
  icon="settings"
  size="lg"
  onClose={() => (ui.settingsLib = null)}
>
  <div class="set-sec">Alapok</div>
  <div class="setrow">
    <div><div class="lbl">Név</div></div>
    <input class="input" bind:value={name} />
  </div>
  <div class="setrow">
    <div><div class="lbl">Célmappa</div></div>
    <div class="row">
      <input class="input mono" bind:value={targetFolder} />
      <button class="btn outline sm" onclick={browse}><Icon name="folder-open" />Tallózás</button>
    </div>
  </div>
  <div class="setrow">
    <div><div class="lbl">Letöltési profil</div><div class="hint">A nem felülírt mezők a profilból öröklődnek.</div></div>
    <select class="input" bind:value={profileId}>
      {#each config.config.profiles as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
    </select>
  </div>

  <div class="set-sec">Formátum és minőség</div>
  <div class="setrow">
    <div><div class="lbl">Tartalomtípus</div></div>
    <div class="seg">
      <button class="seg-opt" class:on={s.contentType === "audio"} onclick={() => (s.contentType = "audio" as ContentType)}>Zene / hang</button>
      <button class="seg-opt" class:on={s.contentType === "video"} onclick={() => (s.contentType = "video" as ContentType)}>Videó</button>
    </div>
  </div>
  {#if s.contentType === "audio"}
    <div class="setrow">
      <div><div class="lbl">Hangformátum</div></div>
      <select class="input" bind:value={s.audioFormat}>
        {#each AUDIO_FORMATS as o (o.v)}<option value={o.v}>{o.l}</option>{/each}
      </select>
    </div>
    <div class="setrow">
      <div><div class="lbl">Minőség</div></div>
      <select class="input" bind:value={s.audioQuality}>
        {#each AUDIO_QUALITY as o (o.v)}<option value={o.v}>{o.l}</option>{/each}
      </select>
    </div>
  {:else}
    <div class="setrow">
      <div><div class="lbl">Videó minőség</div></div>
      <select class="input" bind:value={s.videoQuality}>
        {#each VIDEO_QUALITY as o (o.v)}<option value={o.v}>{o.l}</option>{/each}
      </select>
    </div>
  {/if}

  <div class="set-sec">Fájlnevek</div>
  <div class="setrow">
    <div><div class="lbl">Sorszámozás</div></div>
    <button class="sw" class:on={s.numbering} aria-pressed={s.numbering} aria-label="Sorszámozás" onclick={() => (s.numbering = !s.numbering)}></button>
  </div>
  {#if s.numbering}
    <div class="setrow">
      <div><div class="lbl">Kezdő sorszám és számjegyek</div></div>
      <div class="row">
        <input class="input" type="number" min="0" bind:value={s.numberingStart} style="max-width:120px" />
        <div class="seg">
          <button class="seg-opt" class:on={s.numberingWidth === 3} onclick={() => (s.numberingWidth = 3)}>3 jegy</button>
          <button class="seg-opt" class:on={s.numberingWidth === 4} onclick={() => (s.numberingWidth = 4)}>4 jegy</button>
        </div>
      </div>
    </div>
  {/if}
  <div class="setrow">
    <div><div class="lbl">Fájlnévminta</div><div class="hint">Előnézet: <b class="mono">{preview}</b></div></div>
    <select class="input" bind:value={s.filenameStyle}>
      {#each FILENAME_STYLES as o (o.v)}<option value={o.v}>{o.l}</option>{/each}
    </select>
  </div>
  {#if s.filenameStyle === "custom"}
    <div class="setrow">
      <div><div class="lbl">Egyedi sablon</div><div class="hint">yt-dlp kimeneti sablon (pl. %(title)s).</div></div>
      <input class="input mono" bind:value={s.filenameTemplate} placeholder="%(title)s" />
    </div>
  {/if}
  <div class="setrow">
    <div><div class="lbl">Windows-kompatibilis fájlnév</div></div>
    <button class="sw" class:on={s.windowsSafeName} aria-pressed={s.windowsSafeName} aria-label="Windows-kompatibilis fájlnév" onclick={() => (s.windowsSafeName = !s.windowsSafeName)}></button>
  </div>

  <div class="set-sec">Metaadatok</div>
  <div class="setrow">
    <div><div class="lbl">Album</div></div>
    <input class="input" bind:value={s.album} placeholder="(nincs)" />
  </div>
  <div class="setrow">
    <div><div class="lbl">Playlist neve legyen az album</div></div>
    <button class="sw" class:on={s.usePlaylistAsAlbum} aria-pressed={s.usePlaylistAsAlbum} aria-label="Playlist mint album" onclick={() => (s.usePlaylistAsAlbum = !s.usePlaylistAsAlbum)}></button>
  </div>
  <div class="setrow">
    <div><div class="lbl">Metaadatok beágyazása</div></div>
    <button class="sw" class:on={s.embedMetadata} aria-pressed={s.embedMetadata} aria-label="Metaadatok beágyazása" onclick={() => (s.embedMetadata = !s.embedMetadata)}></button>
  </div>
  <div class="setrow">
    <div><div class="lbl">Borító (thumbnail) beágyazása</div></div>
    <button class="sw" class:on={s.embedThumbnail} aria-pressed={s.embedThumbnail} aria-label="Borító beágyazása" onclick={() => (s.embedThumbnail = !s.embedThumbnail)}></button>
  </div>

  <div class="set-sec">Letöltési viselkedés</div>
  <div class="setrow">
    <div><div class="lbl">Már letöltött fájlok kihagyása</div><div class="hint">A meglévő fájlt kihagyja, a törölt/hiányzót újratölti.</div></div>
    <button class="sw" class:on={s.skipExisting} aria-pressed={s.skipExisting} aria-label="Már letöltöttek kihagyása" onclick={() => (s.skipExisting = !s.skipExisting)}></button>
  </div>
  <div class="setrow">
    <div><div class="lbl">Fejezetek külön fájlba</div></div>
    <button class="sw" class:on={s.splitChapters} aria-pressed={s.splitChapters} aria-label="Fejezetek külön fájlba" onclick={() => (s.splitChapters = !s.splitChapters)}></button>
  </div>

  <button class="adv-toggle" aria-expanded={showAdvanced} onclick={() => (showAdvanced = !showAdvanced)}>
    <Icon name={showAdvanced ? "chevron-down" : "chevron-right"} size={16} />
    Haladó beállítások
  </button>
  {#if showAdvanced}
    <AdvancedSettingsFields {s} />
  {/if}

  {#snippet footer()}
    <button class="btn outline sm" onclick={() => (ui.settingsLib = null)}>Mégse</button>
    <button class="btn prim sm" onclick={save} disabled={busy}><Icon name="check" />Mentés</button>
  {/snippet}
</Modal>

<style>
  .row {
    display: flex;
    gap: 8px;
  }
  .row .input {
    flex: 1;
  }
  .adv-toggle {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    margin-top: 18px;
    padding: 12px 0;
    background: transparent;
    border: 0;
    border-top: 1px solid var(--color-divider);
    cursor: pointer;
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 12px;
    letter-spacing: 0.09em;
    text-transform: uppercase;
    color: var(--color-neutral-500);
  }
  .adv-toggle:hover {
    color: var(--color-text);
  }
</style>
