// Könyvtár-CRUD tiszta logikája az AppConfig-on. Minden művelet új configot ad
// vissza (nem mutál), és karbantartja a libraryOrder-t. Az id-generálás determinisztikus
// tesztelhetőség miatt injektált suffixet kap.

import type { AppConfig } from "../config/types";
import type { LibraryConfig, SourceType } from "../domain/library";

export function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // kombináló ékezetek eltávolítása
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Stabil, egyedi könyvtár-azonosító: slug + rövid suffix, ütközésnél számmal bővítve. */
export function generateLibraryId(name: string, existingIds: string[], suffix: string): string {
  const base = slugify(name) || "konyvtar";
  let id = `${base}-${suffix}`;
  let n = 2;
  while (existingIds.includes(id)) id = `${base}-${suffix}-${n++}`;
  return id;
}

export type NewLibraryInput = {
  name: string;
  icon: string;
  sourceType: SourceType;
  playlistUrl?: string;
  targetFolder: string;
  profileId: string;
};

function ids(config: AppConfig): string[] {
  return config.libraries.map((l) => l.id);
}

export function createLibrary(
  config: AppConfig,
  input: NewLibraryInput,
  suffix: string,
): { config: AppConfig; library: LibraryConfig } {
  const id = generateLibraryId(input.name, ids(config), suffix);
  const library: LibraryConfig = {
    id,
    name: input.name,
    icon: input.icon,
    sourceType: input.sourceType,
    ...(input.sourceType === "playlist" && input.playlistUrl
      ? { playlistUrl: input.playlistUrl }
      : {}),
    targetFolder: input.targetFolder,
    profileId: input.profileId,
    overrides: {},
  };
  return {
    config: {
      ...config,
      libraries: [...config.libraries, library],
      libraryOrder: [...config.libraryOrder, id],
    },
    library,
  };
}

/** Könyvtár másolása: új id, „ (másolat)" névutótag, az eredeti után beszúrva a sorrendben. */
export function copyLibrary(config: AppConfig, id: string, suffix: string): AppConfig {
  const src = config.libraries.find((l) => l.id === id);
  if (!src) return config;
  const newName = `${src.name} (másolat)`;
  const newId = generateLibraryId(newName, ids(config), suffix);
  const copy: LibraryConfig = { ...src, id: newId, name: newName, overrides: { ...src.overrides } };
  const at = config.libraryOrder.indexOf(id);
  const order = [...config.libraryOrder];
  order.splice(at < 0 ? order.length : at + 1, 0, newId);
  return { ...config, libraries: [...config.libraries, copy], libraryOrder: order };
}

export function deleteLibrary(config: AppConfig, id: string): AppConfig {
  return {
    ...config,
    libraries: config.libraries.filter((l) => l.id !== id),
    libraryOrder: config.libraryOrder.filter((x) => x !== id),
  };
}

export function updateLibrary(
  config: AppConfig,
  id: string,
  patch: Partial<Omit<LibraryConfig, "id">>,
): AppConfig {
  return {
    ...config,
    libraries: config.libraries.map((l) => (l.id === id ? { ...l, ...patch } : l)),
  };
}

/** A könyvtár mozgatása a sorrendben (fel = -1, le = +1). */
export function moveLibrary(config: AppConfig, id: string, delta: number): AppConfig {
  const order = [...config.libraryOrder];
  const from = order.indexOf(id);
  if (from < 0) return config;
  const to = from + delta;
  if (to < 0 || to >= order.length) return config;
  order.splice(to, 0, order.splice(from, 1)[0]);
  return { ...config, libraryOrder: order };
}

/** A könyvtárak a libraryOrder szerinti sorrendben (a sorrendben nem szereplők a végén). */
export function orderedLibraries(config: AppConfig): LibraryConfig[] {
  const byId = new Map(config.libraries.map((l) => [l.id, l]));
  const out: LibraryConfig[] = [];
  for (const id of config.libraryOrder) {
    const lib = byId.get(id);
    if (lib) {
      out.push(lib);
      byId.delete(id);
    }
  }
  return [...out, ...byId.values()];
}
