# ROADMAP — yt-downloader

Könyvtárközpontú yt-dlp letöltéskezelő Windowsra. A részletes prompt és a hifi design
megérkezett (`doc/0_starter_prompt.md`, `doc/yt-dlp könyvtári alkalmazás UI.zip`).
A részletes terv: **`doc/implementation-plan.md`** — itt csak a magas szintű állapot.

## Fázis 0 — Váz (kész)

- [x] Tauri v2 + Svelte 5 (SvelteKit SPA) + Bun scaffold
- [x] Architektúra-határok: tiszta `src/lib/core/*.ts`, egyetlen Tauri-határ `src/lib/ipc.ts`
- [x] Single-instance, szigorú CSP, `typecheck` + `test` parancsok

## Fázis 0. szakasz — Repository- és designfelmérés (kész)

- [x] Repository + design ZIP + `mdedit` + CI audit
- [x] `doc/architecture.md`, `doc/configuration-format.md`, `doc/implementation-plan.md`, `doc/risks.md`
- [ ] **Felülvizsgálat / terv jóváhagyása** ← itt tartunk

## MVP szakaszok (a jóváhagyás után)

- [x] 1. Technikai alapok (layout-váz, core-struktúra, ipc-határ, tesztek, CI)
- [x] 2. Konfiguráció, portable mód, könyvtárak
- [x] 3. Environment checker és processzréteg
- [x] 4. URL-listás letöltési MVP
- [x] 5. Playlist és globális műveletek
- [x] 6. MVP UI befejezése és stabilizálás (settings modálok, sötét mód, detail panel,
      napló, build-size riport, MVP-doksi; hátralévő csiszolás: teljes drag&drop, haladó mód → 7. szakasz)

## MVP után

- [~] 7. Advanced settings — **7/1. és 7/2. rész kész** (core: cookie/proxy/rate-limit/retry/
      SponsorBlock/feliratok + biztonságos nyers yt-dlp argumentumok; formátum-csoport: pontos
      formátumválasztó, kodek, konténer, bitráta, FFmpeg args); hátra: 7/3 haladó UI + profilkezelés
- [ ] 8. Párhuzamos letöltés · 9. Előzmények/diagnosztika · 10. Managed tools ·
      11. Alkalmazásfrissítés · 12. Kényelmi funkciók
