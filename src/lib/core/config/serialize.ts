// AppConfig → config.toml szöveg. Az undefined mezőket (pl. playlistUrl URL-listás
// könyvtárnál) eltávolítjuk, mert a TOML nem ismeri az undefined-ot. A kulcssorrend
// a configuration-format.md szerinti, olvasható elrendezést követi.

import { stringify } from "smol-toml";
import type { AppConfig } from "./types";

/** Mélyen eltávolítja az undefined értékű kulcsokat (a TOML nem tudja őket). */
function stripUndefined<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function serializeConfig(config: AppConfig): string {
  // A top-level nem-tábla mezők (schemaVersion, libraryOrder) a táblák ELÉ kerülnek,
  // különben a TOML-ben az utolsó tábla alá csúsznának.
  const ordered = {
    schemaVersion: config.schemaVersion,
    libraryOrder: config.libraryOrder,
    global: config.global,
    toolchain: config.toolchain,
    update: config.update,
    libraries: config.libraries,
    profiles: config.profiles,
  };
  return stringify(stripUndefined(ordered));
}
