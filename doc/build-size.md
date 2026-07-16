# Build-size riport — yt-downloader

Cél: kis méretű személyes utility maradjon (nincs Electron, nincs bundle-ölt Python/FFmpeg).
A méreteket külön kezeljük: app-EXE, frontend, installer, portable ZIP, külső toolok.

## Frontend (production build, `bun run build`)

| Rész | Méret |
|---|---|
| Teljes `build/` (JS + CSS + fontok + ikonok) | ~450 KB |
| JS + CSS assetek | ~309 KB |
| JS gzippelve (a webview így tölti) | ~82 KB |
| Archivo betűk (2 woff2, latin + latin-ext) | ~48 KB |

A Lucide-ikonok **tree-shaken**, csak a ténylegesen használt ikonok kerülnek a bundle-be.
Egyetlen érdemi frontend-függőség a `smol-toml` (config-parse) — kicsi, ESM, típusos.

## Rust app-EXE (`build.bat` / `bun run tauri build`)

A release profil méret-optimalizált (`Cargo.toml`): `lto = true`, `codegen-units = 1`,
`opt-level = "s"`, `panic = "abort"`, `strip = true`. A Tauri app-EXE tipikusan néhány MB
(a webview a rendszer WebView2-jét használja, nem bundle-ölt Chromium).

> A pontos EXE-, MSI- és portable-ZIP-méret a hivatalos (GitLab CI vagy lokális release)
> buildből töltendő ki. Lokálisan: `build.bat` → `target\release\yt_downloader.exe`.

## Külső toolok (NEM az EXE-ben)

A yt-dlp, FFmpeg, FFprobe, Python **nincs** bundle-ölve — rendszer- vagy sidecar-toolként
kezelt (lásd Környezeti állapot). Ezek mérete a felhasználó telepítésétől függ, és tudatosan
külön van tartva az app-mérettől.

## Elv

Nincs indokolatlan méretnövekedés: új frontend-függőség csak indoklással; a nagy opcionális
kodekek (bzip2/zstd) a `zip` crate-nél kikapcsolva (`default-features = false`, csak `deflate`).
