<script lang="ts">
  import Modal from "$lib/components/Modal.svelte";
  import Icon from "$lib/components/Icon.svelte";
  import { ui } from "$lib/state/ui.svelte";
  import { config } from "$lib/state/config.svelte";
  import { libraries } from "$lib/state/libraries.svelte";
  import { pickFolder } from "$lib/ipc";
  import type { SourceType } from "$lib/core/domain/library";

  const ICON_OPTIONS = ["music", "baby", "book-headphones", "radio", "graduation-cap", "mic", "list-music", "film"];

  let name = $state("");
  let sourceType = $state<SourceType>("url-list");
  let playlistUrl = $state("");
  let targetFolder = $state(config.config.global.defaultTargetFolder);
  let profileId = $state(config.config.global.defaultProfileId);
  let icon = $state("music");
  let busy = $state(false);

  const valid = $derived(
    name.trim() !== "" &&
      targetFolder.trim() !== "" &&
      (sourceType !== "playlist" || playlistUrl.trim() !== ""),
  );

  async function browse(): Promise<void> {
    const picked = await pickFolder(targetFolder || undefined);
    if (picked) targetFolder = picked;
  }

  async function create(): Promise<void> {
    if (!valid || busy) return;
    busy = true;
    try {
      const lib = await config.createLibrary({
        name: name.trim(),
        icon,
        sourceType,
        playlistUrl: sourceType === "playlist" ? playlistUrl.trim() : undefined,
        targetFolder: targetFolder.trim(),
        profileId,
      });
      libraries.select(lib.id);
      ui.newLibraryOpen = false;
    } finally {
      busy = false;
    }
  }
</script>

<Modal
  title="Új könyvtár"
  subtitle="Adj meg egy forrást és egy célmappát"
  icon="folder-plus"
  onClose={() => (ui.newLibraryOpen = false)}
>
  <div class="field">
    <label for="lib-name">Név</label>
    <input id="lib-name" class="input" bind:value={name} placeholder="pl. Jazz válogatás" />
  </div>

  <div class="field">
    <label for="lib-icon">Ikon</label>
    <div class="icons">
      {#each ICON_OPTIONS as ic (ic)}
        <button
          class="ic-opt"
          class:on={icon === ic}
          aria-label={ic}
          onclick={() => (icon = ic)}><Icon name={ic} size={18} /></button
        >
      {/each}
    </div>
  </div>

  <div class="field">
    <label for="lib-source">Forrás típusa</label>
    <div class="seg" id="lib-source">
      <button class="seg-opt" class:on={sourceType === "url-list"} onclick={() => (sourceType = "url-list")}>
        URL-lista
      </button>
      <button class="seg-opt" class:on={sourceType === "playlist"} onclick={() => (sourceType = "playlist")}>
        YouTube-playlist
      </button>
    </div>
  </div>

  {#if sourceType === "playlist"}
    <div class="field">
      <label for="lib-url">Playlist URL</label>
      <input id="lib-url" class="input mono" bind:value={playlistUrl} placeholder="https://youtube.com/playlist?list=…" />
    </div>
  {/if}

  <div class="field">
    <label for="lib-folder">Célmappa</label>
    <div class="row">
      <input id="lib-folder" class="input mono" bind:value={targetFolder} placeholder="D:\Letöltések\…" />
      <button class="btn outline sm" onclick={browse}><Icon name="folder-open" />Tallózás</button>
    </div>
  </div>

  <div class="field">
    <label for="lib-profile">Letöltési profil</label>
    <select id="lib-profile" class="input" bind:value={profileId}>
      {#each config.config.profiles as p (p.id)}
        <option value={p.id}>{p.name}</option>
      {/each}
    </select>
  </div>

  {#snippet footer()}
    <button class="btn outline sm" onclick={() => (ui.newLibraryOpen = false)}>Mégse</button>
    <button class="btn prim sm" disabled={!valid || busy} onclick={create}>
      <Icon name="folder-plus" />Létrehozás
    </button>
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
  .icons {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }
  .ic-opt {
    width: 38px;
    height: 38px;
    display: grid;
    place-items: center;
    background: var(--color-surface);
    border: 1px solid var(--color-divider);
    color: var(--color-neutral-700);
    cursor: pointer;
  }
  .ic-opt.on {
    border-color: var(--color-accent);
    color: var(--color-accent);
    background: var(--color-accent-100);
  }
</style>
