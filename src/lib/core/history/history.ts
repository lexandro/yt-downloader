// Letöltési előzmények — runtime/history.jsonl (soronként 1 JSON bejegyzés).
// Tiszta modul: a fájl-I/O az ipc-határon túl (Rust append/read) történik, itt
// csak a bejegyzések felépítése, sorosítása és toleráns visszaolvasása él.

import type { MediaItem } from "../domain/media";

/** Egy előzmény-bejegyzés végkimenetele — csak lezárt (terminális) állapotok. */
export type HistoryOutcome = "completed" | "failed" | "cancelled";

export type HistoryEntry = {
  /** ISO-8601 időbélyeg — a rögzítés pillanata. */
  at: string;
  libId: string;
  libName: string;
  title: string;
  url: string;
  videoId?: string;
  outcome: HistoryOutcome;
  format?: string;
  outputPath?: string;
  sizeBytes?: number;
  error?: string;
  /** Hányadik próbálkozás zárult így (auto-retry esetén > 1). */
  attempts?: number;
};

const OUTCOMES: HistoryOutcome[] = ["completed", "failed", "cancelled"];

/** Egy bejegyzés felépítése egy médiatételből (tiszta, tesztelhető gyár). */
export function historyEntryFor(args: {
  at: string;
  libId: string;
  libName: string;
  item: MediaItem;
  outcome: HistoryOutcome;
  error?: string;
}): HistoryEntry {
  const { at, libId, libName, item, outcome, error } = args;
  return {
    at,
    libId,
    libName,
    title: item.title,
    url: item.url,
    videoId: item.videoId,
    outcome,
    format: item.format,
    outputPath: item.outputPath,
    sizeBytes: item.sizeBytes,
    error: error ?? item.error,
    attempts: item.attempts,
  };
}

/** Egy bejegyzés JSONL-sora. A JSON.stringify a sortöréseket escape-eli, így 1 sor marad. */
export function serializeHistoryEntry(entry: HistoryEntry): string {
  return JSON.stringify(entry);
}

/** Minimális alak-ellenőrzés — a sérült/idegen sorokat a parser átugorja. */
function isHistoryEntry(x: unknown): x is HistoryEntry {
  if (typeof x !== "object" || x === null) return false;
  const e = x as Record<string, unknown>;
  return (
    typeof e.at === "string" &&
    typeof e.libId === "string" &&
    typeof e.title === "string" &&
    typeof e.url === "string" &&
    OUTCOMES.includes(e.outcome as HistoryOutcome)
  );
}

/**
 * A teljes JSONL-tartalom toleráns visszaolvasása: az érvénytelen sorok
 * (félbeszakadt írás, kézi szerkesztés) kimaradnak, a többi megmarad.
 * A sorrend a fájlbeli (időrendi) sorrend.
 */
export function parseHistoryJsonl(text: string | null): HistoryEntry[] {
  if (!text) return [];
  const entries: HistoryEntry[] = [];
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (isHistoryEntry(parsed)) entries.push(parsed);
    } catch {
      // sérült sor — kihagyjuk, a többi bejegyzés érvényes marad
    }
  }
  return entries;
}
