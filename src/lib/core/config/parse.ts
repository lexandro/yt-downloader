// config.toml szöveg → érvényes AppConfig. A folyam: TOML-parse → migráció →
// normalizálás. Szintaktikai hiba esetén értelmezhető üzenet (lehetőleg sorszámmal),
// hogy a hívó megtarthassa az utolsó érvényes állapotot.

import { parse as parseToml } from "smol-toml";
import { runMigrations, MIGRATIONS } from "./migrate";
import { normalizeConfig } from "./normalize";
import { CURRENT_SCHEMA_VERSION, type ConfigParseResult } from "./types";
import { asRecord } from "./coerce";

export function parseConfig(text: string): ConfigParseResult {
  let raw: unknown;
  try {
    raw = parseToml(text);
  } catch (e) {
    const err = e as { message?: string; line?: number };
    return {
      ok: false,
      error: err.message ?? "Érvénytelen TOML-szintaxis",
      line: typeof err.line === "number" ? err.line : undefined,
    };
  }
  const { obj, migrated } = runMigrations(asRecord(raw), CURRENT_SCHEMA_VERSION, MIGRATIONS);
  return { ok: true, config: normalizeConfig(obj), migrated };
}
