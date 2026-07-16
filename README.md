# yt-downloader — yt-dlp Könyvtárkezelő

Natív Windows asztali alkalmazás könyvtárközpontú yt-dlp letöltéskezeléshez —
**Tauri v2 + Svelte 5 + Bun**. Nem általános yt-dlp frontend: a központi fogalom a
**könyvtár** (saját forrás, célmappa, profil, fájlnév-szabály, archívum, szinkronállapot).

## Funkciók (MVP)

- **URL-listás és playlist-könyvtárak** — több YouTube-URL vagy egy playlist forrásként.
- **Letöltés** MP3/M4A/Opus/eredeti hang vagy videó (felbontás/kompatibilitás preset),
  sorszámozott fájlnevekkel, metaadat- és borító-beágyazással.
- **Fájl-létezés alapú kihagyás** — a meglévőt kihagyja, a törölt/hiányzót újratölti.
- **Playlist-frissítés** — csak az új elemek kerülnek várólistára (diff a cache ellen).
- **Globális frissítés + letöltés** — minden könyvtár egy művelettel, összesítő nézettel.
- **Beállítások** könyvtáranként (egyszerű mód) és globálisan (téma, alapmappa/profil).
- **Környezetellenőrzés** (yt-dlp/FFmpeg/Python…) nem blokkoló, a letöltés az ellenőrzésig tiltott.
- **Napló** a yt-dlp/FFmpeg kimenetével, **portable és telepített mód**, export/import,
  live config reload, sötét mód.

## Fejlesztés

```
bun install
bun run tauri dev     # első indításkor a Rust-fordítás percekig tart
```

Előfeltételek: [Rust](https://rustup.rs) + VS Build Tools (C++ workload), Bun.
Letöltéshez a gépen elérhető **yt-dlp** és **FFmpeg** kell (PATH-on vagy az app `tools/` mappájában).

## Build

- `build.bat` — gyors release exe (installer nélkül): `target\release\yt_downloader.exe`
- `bun run tauri build` — teljes release + MSI installer

## Ellenőrzés

```
bun run typecheck
bun run test
cargo test        # a src-tauri/ könyvtárban
```

## Dokumentáció

- `doc/architecture.md` — architektúra (tiszta core, egyetlen ipc-határ, Rust-réteg)
- `doc/configuration-format.md` — config.toml és adatformátum
- `doc/implementation-plan.md` — fázisos terv és állapot
- `doc/build-size.md` — méret-riport
- `ROADMAP.md` — magas szintű állapot
