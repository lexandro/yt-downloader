// Könyvtár-állapot és -kijelölés. A 2. szakaszig statikus példaadatból dolgozik;
// a valódi config-betöltés (core/config + ipc) ott váltja le a forrást.

import type { Library } from "../core/domain/library";
import type { MediaItem } from "../core/domain/media";
import { SAMPLE_LIBRARIES, SAMPLE_ITEMS } from "./sample-data";

class LibraryState {
  items = $state<Library[]>(SAMPLE_LIBRARIES);
  selectedId = $state<string | null>(SAMPLE_LIBRARIES[0]?.id ?? null);

  get selected(): Library | null {
    return this.items.find((lib) => lib.id === this.selectedId) ?? null;
  }

  get selectedItems(): MediaItem[] {
    if (!this.selectedId) return [];
    return SAMPLE_ITEMS[this.selectedId] ?? [];
  }

  select(id: string): void {
    this.selectedId = id;
  }
}

export const libraries = new LibraryState();
