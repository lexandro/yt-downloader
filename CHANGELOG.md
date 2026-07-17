# Changelog

## 0.9.0 — 2026-07-17

First public release.

- **Library-centric downloads** — organize yt-dlp downloads into libraries backed
  by a URL list or a YouTube playlist, each with its own target folder and profile
- **Profiles** — shared download settings (audio/video presets, naming, metadata)
  with per-library overrides, import/export, protected built-ins
- **Parallel download engine** — global + per-library concurrency limits,
  per-item priority, pause/resume, drag & drop reordering, auto-retry policy
- **Playlist sync** — fetch playlist changes, download only new items,
  one-click global refresh across all libraries
- **Advanced settings** — cookies, proxy, rate limit, SponsorBlock, subtitles,
  exact format selector, custom yt-dlp/FFmpeg arguments (never shell strings)
- **History & diagnostics** — download history, missing-file detection,
  re-download in a different format, log export, support bundle (secrets redacted)
- **Managed tools** — download and version yt-dlp / FFmpeg / Deno inside the app
  with checksum verification, working probe, atomic activation and rollback
- **Convenience** — system tray (downloads keep running in background),
  Windows notifications, clipboard URL watcher, URL drag & drop onto the window,
  duplicate media finder, scheduled refresh (in-app timer + Windows Task Scheduler)
- **Signed auto-updates** — built-in updater over GitHub releases; portable mode
  points to the download page instead
- **Portable or installed** — `portable.flag` next to the exe keeps all data
  beside the app; otherwise data lives in the user profile
