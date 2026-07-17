<script lang="ts">
  import Icon from "$lib/components/Icon.svelte";
  import ProfileSettingsDialog from "./ProfileSettingsDialog.svelte";
  import { ui } from "$lib/state/ui.svelte";
  import { config } from "$lib/state/config.svelte";
  import { confirmDialog, messageDialog, pickFile, pickSavePath, readFile, writeFile } from "$lib/ipc";
  import { profileInUseCount } from "$lib/core/profile/profile-ops";
  import { slugify } from "$lib/core/library/library-ops";
  import { log } from "$lib/state/log.svelte";

  const profiles = $derived(config.config.profiles);
  const defaultId = $derived(config.config.global.defaultProfileId);

  async function newProfile(): Promise<void> {
    const id = await config.createProfile("Új profil");
    ui.settingsProfileNew = true; // Mégse esetén törlődik (nincs árva profil)
    ui.settingsProfile = id; // rögtön szerkesztésre nyitjuk
  }

  async function duplicate(id: string): Promise<void> {
    const newId = await config.duplicateProfile(id);
    if (newId) {
      ui.settingsProfileNew = true;
      ui.settingsProfile = newId;
    }
  }

  async function remove(id: string, name: string): Promise<void> {
    const ok = await confirmDialog(`Biztosan törlöd a(z) „${name}" profilt?`, "Profil törlése");
    if (ok) await config.deleteProfile(id);
  }

  /** Egy profil exportálása JSON-fájlba (az id/builtin nélkül — hordozható). */
  async function exportProfile(id: string, name: string): Promise<void> {
    const text = config.exportProfileText(id);
    if (!text) return;
    const dest = await pickSavePath(`${slugify(name) || "profil"}.profile.json`);
    if (!dest) return;
    try {
      await writeFile(dest, text);
      log.add("app", "info", `Profil exportálva: ${name} → ${dest}`);
    } catch {
      log.add("app", "error", "A profil exportálása nem sikerült.");
    }
  }

  /** Profil importálása JSON-fájlból; egyedi profilként, friss id-val jön létre. */
  async function importProfile(): Promise<void> {
    const src = await pickFile([{ name: "Profil JSON", extensions: ["json"] }]);
    if (!src) return;
    try {
      const result = await config.importProfileFromText(await readFile(src));
      if (result.ok) {
        log.add("app", "info", "Profil importálva.");
      } else {
        await messageDialog(result.error, "A profil importálása sikertelen");
      }
    } catch {
      await messageDialog("A fájl nem olvasható.", "A profil importálása sikertelen");
    }
  }
</script>

<div class="view">
  <div class="head">
    <div>
      <h1>Profilok</h1>
      <p class="sub">A letöltési profilok megosztott beállítások; a könyvtárak ezekből öröklődnek.</p>
    </div>
    <div class="headacts">
      <button class="btn outline sm" onclick={importProfile}><Icon name="download" />Importálás</button>
      <button class="btn prim sm" onclick={newProfile}><Icon name="folder-plus" />Új profil</button>
    </div>
  </div>

  <div class="list">
    {#each profiles as p (p.id)}
      {@const inUse = profileInUseCount(config.config, p.id)}
      <div class="prow">
        <Icon name="layers" size={18} />
        <div class="meta">
          <div class="pname">
            {p.name}
            {#if p.id === defaultId}<span class="ptag def">Alapértelmezett</span>{/if}
            {#if p.builtin}<span class="ptag">Beépített</span>{/if}
          </div>
          <div class="pinfo">
            {p.settings.contentType === "audio" ? "Hang" : "Videó"}
            · {inUse === 0 ? "nem használt" : `${inUse} könyvtár használja`}
          </div>
        </div>
        <div class="acts">
          {#if p.id !== defaultId}
            <button class="btn sm" onclick={() => config.setDefaultProfile(p.id)}>Alapértelmezetté</button>
          {/if}
          <button class="btn outline sm" onclick={() => exportProfile(p.id, p.name)}><Icon name="external-link" />Exportálás</button>
          {#if p.builtin}
            <button class="btn outline sm" onclick={() => duplicate(p.id)}><Icon name="link-2" />Másolás</button>
          {:else}
            <button class="btn outline sm" onclick={() => { ui.settingsProfileNew = false; ui.settingsProfile = p.id; }}><Icon name="settings" />Szerkesztés</button>
            <button class="btn outline sm" onclick={() => duplicate(p.id)}><Icon name="link-2" />Másolás</button>
            <button
              class="btn outline sm danger"
              disabled={inUse > 0}
              title={inUse > 0 ? "Használatban lévő profil nem törölhető" : "Profil törlése"}
              onclick={() => remove(p.id, p.name)}
            >
              <Icon name="x" />Törlés
            </button>
          {/if}
        </div>
      </div>
    {/each}
  </div>
</div>

{#if ui.settingsProfile}
  <ProfileSettingsDialog profileId={ui.settingsProfile} />
{/if}

<style>
  .view {
    flex: 1;
    min-width: 0;
    overflow-y: auto;
    padding: 24px 28px;
  }
  .head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 20px;
  }
  h1 {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 22px;
    margin: 0;
  }
  .sub {
    margin: 4px 0 0;
    font-size: 13px;
    color: var(--color-neutral-600);
  }
  .list {
    display: flex;
    flex-direction: column;
    border: 1px solid var(--color-divider);
  }
  .prow {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 14px 16px;
    border-bottom: 1px solid var(--color-divider);
  }
  .prow:last-child {
    border-bottom: 0;
  }
  .meta {
    flex: 1;
    min-width: 0;
  }
  .pname {
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: 600;
    font-size: 14px;
  }
  .pinfo {
    font-size: 12px;
    color: var(--color-neutral-600);
    margin-top: 2px;
  }
  .ptag {
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 10px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    padding: 2px 7px;
    color: var(--color-neutral-600);
    border: 1px solid var(--color-divider);
  }
  .ptag.def {
    color: #fff;
    background: var(--color-accent);
    border-color: var(--color-accent);
  }
  .acts {
    display: flex;
    gap: 8px;
    flex: none;
  }
  .headacts {
    display: flex;
    gap: 8px;
    flex: none;
  }
  .btn.danger:hover:not(:disabled) {
    color: var(--color-error, #c0392b);
    border-color: var(--color-error, #c0392b);
  }
</style>
