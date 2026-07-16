// yt-dlp soronkénti kimenetének értelmezése stabil eseményekre. A gépi progress a
// buildArguments PROGRESS_TEMPLATE-jéből jön ([dlprog] prefix); az utófeldolgozási
// fázisokat a yt-dlp postprocessor-címkéiből ismerjük fel (a progress ne „ragadjon" 100%-on).

import type { DownloadState } from "../domain/media";

export type ProgressEvent =
  | { kind: "progress"; percent: number; speed: string; eta: string }
  | { kind: "phase"; state: DownloadState }
  | { kind: "skipped" }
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

  // Archívum-kihagyás
  if (trimmed.includes("has already been recorded in the archive")) {
    return { kind: "skipped" };
  }

  // Utófeldolgozási fázis: "[ExtractAudio] Destination: …"
  const phaseMatch = trimmed.match(/^\[([A-Za-z]+)\]/);
  if (phaseMatch) {
    const state = PHASE[phaseMatch[1]];
    if (state) return { kind: "phase", state };
  }

  // Hiba
  if (trimmed.startsWith("ERROR:")) {
    return { kind: "error", message: trimmed.slice("ERROR:".length).trim() };
  }

  return null;
}
