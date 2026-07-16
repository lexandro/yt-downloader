// A környezetellenőrzés eredményének típusai (a Rust check_environment kimenetét
// tükrözi, camelCase serde-vel). A UI-státusz származtatása a reducer.ts-ben.

export type ToolMode = "direct" | "python-module" | "missing";

export type ToolInfo = {
  /** "yt-dlp" | "ffmpeg" | "ffprobe" | "python" | "node" | "deno" */
  kind: string;
  required: boolean;
  found: boolean;
  mode: ToolMode;
  path: string;
  version: string | null;
  /** "explicit" | "tools" | "path" | "python-module" | "" */
  source: string;
};

export type EnvironmentReport = {
  tools: ToolInfo[];
  dataDirWritable: boolean;
};

/** Az induló környezetellenőrzés fázisai. */
export type EnvPhase = "idle" | "checking" | "done" | "failed";

export type EnvState = {
  phase: EnvPhase;
  report: EnvironmentReport | null;
};
