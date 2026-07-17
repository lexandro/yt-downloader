<script lang="ts">
  import Modal from "$lib/components/Modal.svelte";
  import Icon from "$lib/components/Icon.svelte";
  import BasicSettingsFields from "./BasicSettingsFields.svelte";
  import AdvancedSettingsFields from "./AdvancedSettingsFields.svelte";
  import { ui } from "$lib/state/ui.svelte";
  import { config } from "$lib/state/config.svelte";
  import { normalizeSettings } from "$lib/core/config/normalize-profile";
  import { hasAdvancedSettings } from "$lib/core/config/advanced-keys";
  import { DEFAULT_PROFILE_SETTINGS } from "$lib/core/config/defaults";
  import type { ProfileSettings } from "$lib/core/domain/profile";

  let { profileId }: { profileId: string } = $props();

  const profile = config.config.profiles.find((p) => p.id === profileId);

  let s = $state<ProfileSettings>(
    profile ? { ...profile.settings } : { ...DEFAULT_PROFILE_SETTINGS },
  );
  let name = $state(profile?.name ?? "");
  let busy = $state(false);
  let showAdvanced = $state(hasAdvancedSettings(s));

  async function save(): Promise<void> {
    if (busy) return;
    busy = true;
    try {
      // normalizeSettings visszakényszeríti az érvénytelen mezőket (pl. kiürített szám-input).
      await config.saveProfile(profileId, name, normalizeSettings(s));
      ui.settingsProfileNew = false;
      ui.settingsProfile = null;
    } finally {
      busy = false;
    }
  }

  // Mégse/bezárás: a frissen létrehozott (még nem mentett) profilt eldobjuk, hogy ne
  // maradjon „árva" profil a listában. A meglévőt csak becsukjuk.
  async function cancel(): Promise<void> {
    const wasNew = ui.settingsProfileNew;
    ui.settingsProfileNew = false;
    ui.settingsProfile = null;
    if (wasNew) await config.deleteProfile(profileId);
  }
</script>

<Modal
  title="Profil beállításai"
  subtitle={profile?.name}
  icon="layers"
  size="lg"
  onClose={cancel}
>
  <div class="set-sec">Alapok</div>
  <div class="setrow">
    <div><div class="lbl">Profil neve</div></div>
    <input class="input" bind:value={name} />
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
    <button class="btn outline sm" onclick={cancel}>Mégse</button>
    <button class="btn prim sm" onclick={save} disabled={busy}><Icon name="check" />Mentés</button>
  {/snippet}
</Modal>
