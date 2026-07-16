// A környezet-állapot tiszta származtatása. A letöltésindítás blokkoló feltétele:
// az összes KÖTELEZŐ eszköz megvan, és az adatkönyvtár írható. A távoli
// verzióellenőrzés (freshness) NEM blokkol — az a helyi működést nem érinti.

import type { EnvironmentReport, EnvState, ToolInfo } from "./types";

/** A kötelező eszközök mind megvannak-e. */
export function requiredToolsPresent(report: EnvironmentReport): boolean {
  return report.tools.filter((t) => t.required).every((t) => t.found);
}

/** A hiányzó kötelező eszközök (érthető hibamegjelenítéshez). */
export function missingRequired(report: EnvironmentReport): ToolInfo[] {
  return report.tools.filter((t) => t.required && !t.found);
}

/** Letöltésindítás engedélyezett-e: az ellenőrzés lefutott, minden kötelező kész, írható a mappa. */
export function canStartDownloads(state: EnvState): boolean {
  if (state.phase !== "done" || state.report === null) return false;
  return requiredToolsPresent(state.report) && state.report.dataDirWritable;
}

/** Ellenőrzött komponensek száma / összes (a betöltő sávhoz: „X/Y ellenőrizve"). */
export function checkedCounts(report: EnvironmentReport): { checked: number; total: number } {
  return { checked: report.tools.filter((t) => t.found).length, total: report.tools.length };
}
