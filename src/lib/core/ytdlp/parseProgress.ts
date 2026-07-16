// yt-dlp soronkénti kimenetének értelmezése stabil eseményekre. A gépi progress a
// buildArguments PROGRESS_TEMPLATE-jéből jön ([dlprog] prefix); az utófeldolgozási
// fázisokat a yt-dlp postprocessor-címkéiből ismerjük fel (a progress ne „ragadjon" 100%-on).

import type { DownloadState } from "../domain/media";

export type ProgressEvent =
  | { kind: "progress"; percent: number; speed: string; eta: string }
  | { kind: "phase"; state: DownloadState; path?: string }
  | { kind: "destination"; path: string }
  | { kind: "skipped"; path?: string }
  | { kind: "error"; message: string };

// Postprocessor-címke → állapot.
const PHASE: Record<string, DownloadState> = {
  ExtractAudio: "postProcessing",
  VideoConvertor: "postProcessing",
  Merger: "postProcessing",
  EmbedThumbnail: "postProcessing",
  SplitChapters: "postProcessing",
  Metadata: "writingMetadata",
  ModifyChapters: "postProcessing",
};

export function parseProgressLine(line: string): ProgressEvent | null {
  const trimmed = line.trim();

  // Gépi progress: "[dlprog]  42.3%|1.20MiB/s|00:12"
  const dl = trimmed.indexOf("[dlprog]");
  if (dl !== -1) {
    const rest = trimmed.slice(dl + "[dlprog]".length).trim();
    const [pctStr = "", speed = "", eta = ""] = rest.split("|").map((s) => s.trim());
    const percent = parseFloat(pctStr.replace("%", ""));
    return {
      kind: "progress",
      percent: Number.isFinite(percent) ? percent : 0,
      speed: speed && speed !== "Unknown" ? speed : "",
      eta: eta && eta !== "Unknown" ? eta : "",
    };
  }

  // Kihagyás, mert a fájl már megvan (fájl-létezés alapú) — a fájlnévvel együtt.
  const already = trimmed.match(/^\[download\]\s+(.+?) has already been downloaded/);
  if (already) return { kind: "skipped", path: already[1].trim() };

  // Kihagyás archívum alapján (örökölt / playlist) — fájlnév nélkül.
  if (trimmed.includes("has already been recorded in the archive")) {
    return { kind: "skipped" };
  }

  const destMatch = trimmed.match(/Destination:\s*(.+)$/);
  const mergeMatch = trimmed.match(/Merging formats into "(.+)"$/);
  const path = destMatch?.[1]?.trim() ?? mergeMatch?.[1]?.trim();

  // Utófeldolgozási fázis (opcionálisan a kimeneti úttal együtt), pl.
  // "[ExtractAudio] Destination: …" → fázis + kimeneti fájl egyszerre.
  const phaseMatch = trimmed.match(/^\[([A-Za-z]+)\]/);
  if (phaseMatch && PHASE[phaseMatch[1]]) {
    return path ? { kind: "phase", state: PHASE[phaseMatch[1]], path } : { kind: "phase", state: PHASE[phaseMatch[1]] };
  }

  // Sima kimeneti fájl (fázis-előtag nélkül), pl. "[download] Destination: …"
  if (path) return { kind: "destination", path };

  // Hiba
  if (trimmed.startsWith("ERROR:")) {
    return { kind: "error", message: trimmed.slice("ERROR:".length).trim() };
  }

  return null;
}
