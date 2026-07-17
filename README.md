# yt-downloader

[![GitHub release](https://img.shields.io/github/v/release/lexandro/yt-downloader)](https://github.com/lexandro/yt-downloader/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](./LICENSE)

A **library-centric download manager** for [yt-dlp](https://github.com/yt-dlp/yt-dlp)
on Windows — built with [Tauri 2](https://tauri.app) (Rust) and
[Svelte 5](https://svelte.dev). Native WebView2, small binary, no Electron bloat.

Instead of pasting one URL at a time, you organize downloads into **libraries**:
a music playlist you keep in sync, a list of lectures, a podcast feed. Each
library has its own target folder and download profile; the app fetches what's
new, numbers and tags the files, and keeps a history of everything it did.

![Library view — light theme](docs/screenshots/library-light.png)

<details>
<summary><b>Dark theme</b></summary>

![Library view — dark theme](docs/screenshots/library-dark.png)

</details>

## Install

- **Installer**: grab the `.msi` from the [latest release](https://github.com/lexandro/yt-downloader/releases/latest)
- **Portable**: after installing (or building), copy the exe anywhere and put an
  empty `portable.flag` file next to it — all data stays beside the app

Updates arrive through the **built-in signed updater** (checked on startup,
or Help → *Frissítés keresése*). Portable installs are pointed to the download
page instead of silently replacing files.

> This is a personal project first — there is no winget/chocolatey package.
> The UI is currently **Hungarian**.

### First run

The app needs `yt-dlp` and `FFmpeg`. You have two options:

1. **Managed (recommended)** — open *Eszközök → Eszközkezelő* and install
   yt-dlp / FFmpeg (and optionally Deno as a JS runtime for yt-dlp) with one
   click. Downloads are checksum-verified, probed, versioned under the app's
   data folder, and can be rolled back to any previous version.
2. **System** — if the tools are already on your `PATH` (or you set explicit
   paths in the settings), the app just uses them. It never modifies your
   system-installed tools.

## Features

**Libraries & sync**

- Libraries backed by a **URL list** (one URL per line, comments preserved) or
  a **YouTube playlist** kept in sync — refresh shows what's new, removed or
  became unavailable, and downloads only the new items
- One-click **global refresh** across all libraries with a summary
- Skip-existing via file check **and** yt-dlp download archive as a second layer

**Download engine**

- **Parallel downloads** with global and per-library concurrency limits
- Per-item **priority**, *bump to front*, **pause/resume**, hard stop,
  **auto-retry** policy for failed items
- Drag & drop **reordering** that rewrites the source list (comments follow
  their URL), live progress with speed/ETA, post-processing phases shown
  explicitly

**Profiles & formats**

- Shared **download profiles** (music MP3, best video, compatible MP4, small
  video, podcast) with per-library overrides — protected built-ins, duplicate /
  import / export
- Filename templates with numbering, Windows-safe name sanitization matching
  the preview exactly, album/metadata/thumbnail embedding, chapter splitting
- Advanced: cookies (browser/file), proxy, rate limit, retries, SponsorBlock,
  subtitles, exact `-f` selector, codec/container preferences, raw yt-dlp and
  FFmpeg arguments — always passed as argument lists, **never** shell strings

**History & diagnostics**

- Download **history** (JSONL on disk), missing-file detection with forced
  re-download, **re-download in a different format** without touching the profile
- Environment checker, streaming self-test, log export, **support bundle**
  with secrets redacted (proxy, cookie paths, raw args never leave the machine)

**Convenience**

- **System tray**: closing the window during active downloads hides the app to
  the tray instead of killing them; Windows **notifications** on queue finish
- Clipboard **URL watcher** (opt-in, suggestion only — nothing is added
  silently) and URL **drag & drop** onto the window
- **Duplicate media finder** across libraries, scheduled refresh (in-app timer
  or a daily **Windows Task Scheduler** task that works while the app is closed)

**Data you can trust**

- Everything lives in human-readable files: `config.toml`, `sources/*.txt`,
  `history.jsonl` — no database. Atomic writes with `.bak`, backup export /
  import as ZIP, external edits picked up live
- **Portable mode**: the whole state travels with the exe

## Building from source

Prerequisites: [Bun](https://bun.sh), [Rust](https://rustup.rs) (MSVC toolchain),
WebView2 (part of Windows 10/11).

```powershell
bun install
bun run tauri dev      # development (first Rust build takes a few minutes)
bun run typecheck      # svelte-check, must be green
bun run test           # vitest (core logic)
build.bat              # quick local release exe (no installer)
bun run tauri build    # full release + MSI
```

Developer documentation lives in [`docs/`](docs/) (architecture, configuration
format, implementation plan — in Hungarian). Maintainer releases are produced
by `scripts/release.ts` (signed build + `latest.json` + GitHub release).

## Disclaimer

This tool is a frontend for yt-dlp intended for downloading content **you have
the right to download** (your own uploads, Creative Commons material, content
your local law permits you to archive for personal use). Respect the terms of
service of the platforms you use and the rights of content creators.

## License

[MIT](./LICENSE)
