// Diagnosztika-mentés és support-csomag összeállítása. A tiszta szövegépítés és
// a titok-kitakarás a core/diagnostics-ban él; itt csak az adatgyűjtés (store-ok),
// a célfájl-választás és a mentés történik.

import { serializeConfig } from "$lib/core/config/serialize";
import { redactConfig } from "$lib/core/diagnostics/redact";
import { buildDiagnosticsReport } from "$lib/core/diagnostics/report";
import { toAppError } from "$lib/core/errors/app-error";
import {
  appVersion,
  exportSupportBundle,
  pickSavePath,
  readHistory,
  writeFile,
  type BundleFile,
} from "$lib/ipc";
import { config } from "$lib/state/config.svelte";
import { environment } from "$lib/state/environment.svelte";
import { log } from "$lib/state/log.svelte";
import { storage } from "$lib/state/storage.svelte";

async function diagnosticsText(): Promise<string> {
  const version = await appVersion().catch(() => "ismeretlen");
  return buildDiagnosticsReport({
    appVersion: version,
    generatedAt: new Date().toISOString(),
    storage: storage.info,
    environment: environment.report,
    global: config.config.global,
    libraryCount: config.config.libraries.length,
    profileCount: config.config.profiles.length,
  });
}

/** Diagnosztikai riport mentése szövegfájlba. */
export async function saveDiagnostics(): Promise<void> {
  const dest = await pickSavePath("yt-downloader-diagnosztika.txt");
  if (!dest) return;
  try {
    await writeFile(dest, await diagnosticsText());
    log.add("app", "info", `Diagnosztikai riport mentve: ${dest}`);
  } catch (e) {
    log.add("app", "error", `A diagnosztika mentése nem sikerült: ${toAppError(e).message}`);
  }
}

/** Support-csomag (ZIP) mentése — érzékeny adat (proxy, cookie, nyers argumentum) nélkül. */
export async function saveSupportBundle(): Promise<void> {
  const dest = await pickSavePath("yt-downloader-support.zip");
  if (!dest) return;
  try {
    const files: BundleFile[] = [
      { name: "diagnostics.txt", content: await diagnosticsText() },
      { name: "config-redacted.toml", content: serializeConfig(redactConfig(config.config)) },
      { name: "app.log", content: log.asText() },
      { name: "history.jsonl", content: (await readHistory().catch(() => null)) ?? "" },
    ];
    await exportSupportBundle(dest, files);
    log.add("app", "info", `Support-csomag mentve: ${dest}`);
  } catch (e) {
    log.add("app", "error", `A support-csomag mentése nem sikerült: ${toAppError(e).message}`);
  }
}
