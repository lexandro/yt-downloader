// Központi napló: a yt-dlp/ffmpeg folyamatok soronkénti kimenete + app-események.
// A hibák és a nyers eszközkimenet itt láthatók (diagnosztika, hibakeresés).

import { onProcessOutput } from "../ipc";

export type LogLevel = "info" | "warn" | "error" | "debug";

export type LogLine = {
  time: string;
  source: string;
  level: LogLevel;
  text: string;
};

const MAX_LINES = 2000;

function now(): string {
  return new Date().toLocaleTimeString("hu-HU");
}

/** Forrás- és szint-felismerés a nyers sorból (pl. "[youtube] …", "ERROR: …"). */
function classify(line: string, stderr: boolean): { source: string; level: LogLevel } {
  const bracket = line.match(/^\[([A-Za-z0-9_.:-]+)\]/);
  const source = bracket ? bracket[1] : "yt-dlp";
  let level: LogLevel = stderr ? "warn" : "info";
  if (/^ERROR:|\bERROR\b/.test(line)) level = "error";
  else if (/^WARNING:|\bWARNING\b/i.test(line)) level = "warn";
  return { source, level };
}

class LogStore {
  lines = $state<LogLine[]>([]);
  #ready = false;

  add(source: string, level: LogLevel, text: string): void {
    const next = this.lines.length >= MAX_LINES ? this.lines.slice(-(MAX_LINES - 1)) : this.lines;
    this.lines = [...next, { time: now(), source, level, text }];
  }

  clear(): void {
    this.lines = [];
  }

  /** A napló szövege másoláshoz/mentéshez. */
  asText(): string {
    return this.lines.map((l) => `${l.time} [${l.source}] ${l.text}`).join("\n");
  }

  /** Feliratkozás a folyamatok kimenetére (egyszer). */
  async initEvents(): Promise<void> {
    if (this.#ready) return;
    this.#ready = true;
    try {
      await onProcessOutput((e) => {
        const { source, level } = classify(e.line, e.stream === "stderr");
        this.add(source, level, e.line);
      });
    } catch {
      // nem-Tauri környezet
    }
  }
}

export const log = new LogStore();
