// Könyvtár-kijelölés és a UI által látott Library runtime nézet. A perzisztens
// adat a config store-ból jön; a runtime állapot (status, newCount) a 3./5. szakaszban
// töltődik fel valós adattal — addig alapértelmezett „naprakész".

import type { Library, LibraryConfig, LibraryStatus } from "../core/domain/library";
import type { MediaItem } from "../core/domain/media";
import { orderedLibraries } from "../core/library/library-ops";
import { activeCount } from "../core/queue/scheduler";
import { config } from "./config.svelte";
import { media } from "./media.svelte";

// A runtime státusz és az új-elem szám a letöltés-store aktuális tételeiből származik.
function toRuntime(lib: LibraryConfig): Library {
  const items = media.itemsFor(lib.id);
  const newCount = items.filter((i) => i.state === "pending").length;
  let status: LibraryStatus;
  if (activeCount(items) > 0) status = "running";
  else if (items.some((i) => i.state === "failed")) status = "error";
  else if (items.some((i) => i.state === "missing")) status = "check-needed";
  else if (newCount > 0) status = "new-items";
  else status = "up-to-date";
  return { ...lib, status, newCount };
}

class LibraryState {
  selectedId = $state<string | null>(null);

  get items(): Library[] {
    return orderedLibraries(config.config).map(toRuntime);
  }

  get selected(): Library | null {
    return this.items.find((lib) => lib.id === this.selectedId) ?? null;
  }

  get selectedItems(): MediaItem[] {
    // A valós médiatételek a 4. szakaszban (letöltés/metadata) töltődnek be.
    return [];
  }

  select(id: string): void {
    this.selectedId = id;
  }

  /** Ha nincs kijelölés, az első könyvtárra állítja (induláskor / törlés után). */
  ensureSelection(): void {
    const list = this.items;
    if (list.length === 0) {
      this.selectedId = null;
    } else if (!this.selectedId || !list.some((l) => l.id === this.selectedId)) {
      this.selectedId = list[0].id;
    }
  }
}

export const libraries = new LibraryState();
