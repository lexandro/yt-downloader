// Ember által olvasható diagnosztikai riport (environment diagnostics) a
// support-csomaghoz és a különálló mentéshez. Tiszta szövegépítés — az adatok
// összegyűjtése a hívó (feature-réteg) dolga.

import type { EnvironmentReport } from "../environment/types";
import type { GlobalSettings } from "../domain/settings";
import type { StorageInfo } from "../domain/storage";

export type DiagnosticsInput = {
  appVersion: string;
  /** ISO-8601 időbélyeg — a riport készítésének ideje. */
  generatedAt: string;
  storage: StorageInfo | null;
  environment: EnvironmentReport | null;
  global: GlobalSettings;
  libraryCount: number;
  profileCount: number;
};

function toolLines(env: EnvironmentReport | null): string[] {
  if (!env) return ["  (nem futott környezetellenőrzés)"];
  const lines = env.tools.map((t) => {
    const status = t.found ? `OK (${t.version ?? "verzió ismeretlen"})` : "HIÁNYZIK";
    const extras = [t.mode !== "missing" ? t.mode : "", t.path].filter(Boolean).join(" · ");
    return `  ${t.kind}${t.required ? "" : " (opcionális)"}: ${status}${extras ? ` — ${extras}` : ""}`;
  });
  lines.push(`  adatkönyvtár írható: ${env.dataDirWritable ? "igen" : "NEM"}`);
  return lines;
}

export function buildDiagnosticsReport(input: DiagnosticsInput): string {
  const { appVersion, generatedAt, storage, environment, global, libraryCount, profileCount } =
    input;
  const lines = [
    "yt-downloader — diagnosztikai riport",
    `készült: ${generatedAt}`,
    `app-verzió: ${appVersion}`,
    "",
    "[tárolás]",
    storage
      ? `  mód: ${storage.mode} · adatkönyvtár: ${storage.dataDir} · írható: ${storage.writable ? "igen" : "NEM"}`
      : "  (nem elérhető)",
    "",
    "[környezet]",
    ...toolLines(environment),
    "",
    "[beállítások]",
    `  párhuzamos letöltések: ${global.concurrentDownloads} · könyvtárankénti limit: ${global.maxPerLibraryDownloads}`,
    `  auto-retry: ${global.autoRetryFailed} · fragment-szálak: ${global.fragmentThreads}`,
    `  könyvtárak: ${libraryCount} · profilok: ${profileCount}`,
    "",
  ];
  return lines.join("\n");
}
