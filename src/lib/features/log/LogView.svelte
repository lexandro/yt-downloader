<script lang="ts">
  import Icon from "$lib/components/Icon.svelte";
  import { log, type LogLevel } from "$lib/state/log.svelte";
  import { ui } from "$lib/state/ui.svelte";
  import { pickSavePath, writeFile } from "$lib/ipc";

  let filter = $state<LogLevel | "all">("all");

  const levels: { value: LogLevel | "all"; label: string }[] = [
    { value: "all", label: "Mind" },
    { value: "info", label: "Info" },
    { value: "warn", label: "Figyelm." },
    { value: "error", label: "Hiba" },
  ];

  const visible = $derived(
    filter === "all" ? log.lines : log.lines.filter((l) => l.level === filter),
  );

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(log.asText());
    } catch {
      // vágólap nem elérhető
    }
  }

  /** A teljes napló mentése szövegfájlba (log export). */
  async function saveToFile(): Promise<void> {
    const dest = await pickSavePath("yt-downloader-log.txt");
    if (!dest) return;
    try {
      await writeFile(dest, log.asText());
      log.add("app", "info", `Napló mentve: ${dest}`);
    } catch {
      log.add("app", "error", "A napló mentése nem sikerült.");
    }
  }
</script>

<div class="main">
  <div class="lhead">
    <button class="btn outline sm" onclick={() => ui.setView("library")}><Icon name="x" />Vissza</button>
    <h2>Napló</h2>
    <div class="seg">
      {#each levels as l (l.value)}
        <button class="seg-opt" class:on={filter === l.value} onclick={() => (filter = l.value)}>{l.label}</button>
      {/each}
    </div>
    <button class="btn outline sm" onclick={copy}><Icon name="scroll-text" />Másolás</button>
    <button class="btn outline sm" onclick={saveToFile}><Icon name="download" />Mentés fájlba</button>
    <button class="btn outline sm" onclick={() => log.clear()}><Icon name="x" />Törlés</button>
  </div>

  <div class="console">
    {#each visible as line, i (i)}<div class="line {line.level}"><span class="t">{line.time}</span><span class="src">[{line.source}]</span> {line.text}</div>{:else}<div class="empty">A napló üres. A yt-dlp/ffmpeg kimenete és az app-események itt jelennek meg.</div>{/each}
  </div>

  <div class="lfoot">{log.lines.length} sor</div>
</div>

<style>
  .main {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .lhead {
    flex: none;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 14px 22px;
    border-bottom: 2px solid var(--color-divider);
  }
  .lhead h2 {
    font-size: 22px;
    margin-right: auto;
  }
  .console {
    flex: 1;
    overflow: auto;
    background: #201e1d;
    color: #d7d3d3;
    font-family: var(--font-mono);
    font-size: 12px;
    line-height: 1.6;
    padding: 12px 16px;
    white-space: pre-wrap;
    word-break: break-word;
    user-select: text;
  }
  .line .t {
    color: #7d7979;
    margin-right: 8px;
  }
  .line .src {
    color: #8fb8e0;
    margin-right: 6px;
  }
  .line.warn {
    color: #e0b070;
  }
  .line.error {
    color: #ff9783;
  }
  .line.error .src {
    color: #ff9783;
  }
  .line.debug {
    color: #8f8b8b;
  }
  .empty {
    color: #7d7979;
  }
  .lfoot {
    flex: none;
    padding: 6px 16px;
    font-size: 12px;
    color: var(--color-neutral-600);
    border-top: 1px solid var(--color-divider);
  }
</style>
