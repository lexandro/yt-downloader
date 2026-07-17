<script lang="ts">
  import { onMount } from "svelte";
  import Modal from "$lib/components/Modal.svelte";
  import Icon from "$lib/components/Icon.svelte";
  import { ui } from "$lib/state/ui.svelte";
  import { config } from "$lib/state/config.svelte";
  import { downloads } from "$lib/state/downloads.svelte";
  import { media } from "$lib/state/media.svelte";
  import { readSourceList, writeSourceList } from "$lib/ipc";
  import { parseUrlList, extractUrls, normalizePaste, findDuplicateUrls, urlsToLines, serializeUrlList } from "$lib/core/urllist/url-list";

  let { libId }: { libId: string } = $props();

  const library = $derived(config.config.libraries.find((l) => l.id === libId) ?? null);

  let urls = $state<string[]>([]);
  let draft = $state("");
  let busy = $state(false);
  let skippedNote = $state("");

  const duplicates = $derived(new Set(findDuplicateUrls(urls)));

  /** Új URL-ek szűrése a már meglévők és egymás ellen (dedup, felhasználói jelzéssel). */
  function dedupeAgainstExisting(candidates: string[]): { added: string[]; skipped: number } {
    const seen = new Set(urls);
    const added: string[] = [];
    let skipped = 0;
    for (const u of candidates) {
      if (seen.has(u)) skipped++;
      else {
        seen.add(u);
        added.push(u);
      }
    }
    return { added, skipped };
  }

  // A forrásfájl betöltése EGYSZER, megnyitáskor. Csak akkor írjuk felül a listát, ha
  // a felhasználó közben még nem adott hozzá URL-t (késve beérkező betöltés elleni védelem).
  onMount(() => {
    void (async () => {
      try {
        const text = (await readSourceList(libId)) ?? "";
        const loaded = extractUrls(parseUrlList(text));
        if (urls.length === 0 && loaded.length > 0) urls = loaded;
      } catch {
        // marad a jelenlegi (üres) lista
      }
    })();
  });

  function addDraft(): void {
    const { added, skipped } = dedupeAgainstExisting(normalizePaste(draft));
    if (added.length > 0) urls = [...urls, ...added];
    skippedNote = skipped > 0 ? `${skipped} már szereplő URL kihagyva.` : "";
    draft = "";
  }

  function remove(i: number): void {
    urls = urls.filter((_, idx) => idx !== i);
  }

  function move(i: number, delta: number): void {
    const to = i + delta;
    if (to < 0 || to >= urls.length) return;
    const next = [...urls];
    next.splice(to, 0, next.splice(i, 1)[0]);
    urls = next;
  }

  let copiedIdx = $state<number | null>(null);
  async function copy(i: number): Promise<void> {
    try {
      await navigator.clipboard.writeText(urls[i]);
      copiedIdx = i;
      setTimeout(() => {
        if (copiedIdx === i) copiedIdx = null;
      }, 1200);
    } catch {
      // vágólap nem elérhető
    }
  }

  async function save(): Promise<void> {
    if (busy) return;
    busy = true;
    try {
      // A még be nem illesztett piszkozatot is beolvasztjuk (dedupolva), hogy a
      // „paste → Mentés" (a Hozzáadás kihagyásával) se vesszen el.
      const finalUrls = [...urls, ...dedupeAgainstExisting(normalizePaste(draft)).added];
      await writeSourceList(libId, serializeUrlList(urlsToLines(finalUrls)));
      if (library) await media.loadLibrary(library, true);
      ui.urlEditorLib = null;
    } catch {
      // a hiba a naplóba kerül; a szerkesztő nyitva marad
    } finally {
      busy = false;
    }
  }
</script>

<Modal
  title="URL-lista szerkesztése"
  subtitle={library ? library.name : ""}
  icon="link"
  onClose={() => (ui.urlEditorLib = null)}
>
  <div class="paste">
    <textarea
      class="input"
      rows="3"
      bind:value={draft}
      placeholder="Illessz be egy vagy több URL-t (soronként egyet), majd Hozzáadás…"
    ></textarea>
    <button class="btn outline sm" onclick={addDraft} disabled={draft.trim() === ""}>
      <Icon name="link" />Hozzáadás
    </button>
  </div>

  {#if skippedNote}
    <div class="warn"><Icon name="triangle-alert" size={14} />{skippedNote}</div>
  {/if}
  {#if duplicates.size > 0}
    <div class="warn"><Icon name="triangle-alert" size={14} />{duplicates.size} duplikált URL a listában.</div>
  {/if}

  <div class="rows">
    {#each urls as url, i (i)}
      <div class="row" class:dup={duplicates.has(url)}>
        <span class="num">{String(i + 1).padStart(2, "0")}</span>
        <input class="input mono url-in" bind:value={urls[i]} spellcheck="false" aria-label="URL {i + 1}" />
        <div class="acts">
          <button class="ib" aria-label="Másolás" title="URL másolása" onclick={() => copy(i)}>
            <Icon name={copiedIdx === i ? "check" : "link-2"} size={14} />
          </button>
          <button class="ib" aria-label="Feljebb" title="Feljebb" onclick={() => move(i, -1)}><Icon name="arrow-up-down" size={14} /></button>
          <button class="ib" aria-label="Lejjebb" title="Lejjebb" onclick={() => move(i, 1)}><Icon name="arrow-up-down" size={14} /></button>
          <button class="ib danger" aria-label="Törlés" title="Törlés" onclick={() => remove(i)}><Icon name="x" size={14} /></button>
        </div>
      </div>
    {:else}
      <div class="empty">Még nincs URL. Illessz be néhányat fent.</div>
    {/each}
  </div>

  {#snippet footer()}
    <span class="info">{urls.length} URL · a sorrend egyben a letöltési sorrend</span>
    <button class="btn outline sm" onclick={() => (ui.urlEditorLib = null)}>Mégse</button>
    <button class="btn prim sm" onclick={save} disabled={busy}><Icon name="check" />Mentés</button>
  {/snippet}
</Modal>

<style>
  .paste {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    margin-bottom: 12px;
  }
  .paste textarea {
    flex: 1;
    resize: vertical;
  }
  .warn {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12.5px;
    color: var(--color-warn-text);
    margin-bottom: 10px;
  }
  .rows {
    display: flex;
    flex-direction: column;
    border: 1px solid var(--color-divider);
  }
  .row {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 7px 10px;
    border-bottom: 1px solid var(--color-divider);
  }
  .row:last-child {
    border-bottom: 0;
  }
  .row.dup {
    background: var(--color-accent-100);
  }
  .num {
    color: var(--color-neutral-500);
    font-variant-numeric: tabular-nums;
    width: 26px;
  }
  .url-in {
    flex: 1;
    min-width: 0;
    min-height: 30px;
    font-size: 12.5px;
    padding: 4px 8px;
  }
  .acts {
    display: flex;
    gap: 2px;
  }
  .ib {
    width: 28px;
    height: 28px;
    display: grid;
    place-items: center;
    background: transparent;
    border: 0;
    color: var(--color-neutral-700);
    cursor: pointer;
  }
  .ib:hover {
    background: color-mix(in srgb, var(--color-text) 8%, transparent);
  }
  .ib.danger:hover {
    background: var(--color-accent-100);
    color: var(--color-accent-800);
  }
  .empty {
    padding: 20px;
    text-align: center;
    color: var(--color-neutral-500);
    font-size: 13px;
  }
  .info {
    margin-right: auto;
    font-size: 12px;
    color: var(--color-neutral-600);
  }
</style>
