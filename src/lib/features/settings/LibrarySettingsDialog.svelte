<script lang="ts">
  import Modal from "$lib/components/Modal.svelte";
  import Icon from "$lib/components/Icon.svelte";
  import BasicSettingsFields from "./BasicSettingsFields.svelte";
  import AdvancedSettingsFields from "./AdvancedSettingsFields.svelte";
  import { ui } from "$lib/state/ui.svelte";
  import { config } from "$lib/state/config.svelte";
  import { pickFolder } from "$lib/ipc";
  import { effectiveSettings } from "$lib/core/config/effective";
  import { diffSettings } from "$lib/core/config/overrides";
  import { normalizeOverrides } from "$lib/core/config/normalize-profile";
  import { DEFAULT_PROFILE_SETTINGS } from "$lib/core/config/defaults";
  import { hasAdvancedSettings } from "$lib/core/config/advanced-keys";
  import type { ProfileSettings } from "$lib/core/domain/profile";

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

  <BasicSettingsFields {s} />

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
</style>
