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

- [x] 7. Advanced settings — **kész** (7/1 hálózat/megbízhatóság + nyers argumentumok · 7/2
      formátum-csoport + FFmpeg args · 7/3a haladó beállítási UI · 7/3b profilkezelés: védett
      beépített profilok, blokkolt törlés használatban, közös beállítás-komponensek)
- [x] 8. Párhuzamos letöltés — **kész** (core ütemező, több-slotos motor, globális +
      könyvtárankénti limit, per-tétel prioritás, pause/resume, drag&drop, auto-retry);
      az ütemezés a 12. szakaszhoz került
- [x] 9. Előzmények/diagnosztika — **kész** (history.jsonl + Előzmények nézet, hiányzó fájl
      felismerés, újraletöltés más formátumban, log export, diagnosztikai riport,
      support-csomag érzékeny adatok nélkül)
- [x] 10. Managed tools — **kész** (verziózott `data/tools/<eszköz>/<verzió>/`, letöltés +
      SHA-256 + működési próba + atomi átváltás, rollback, Eszközkezelő UI; yt-dlp / FFmpeg /
      Deno managed, Node/Python csak detektált rendszer-eszköz marad)
- [x] 12. Kényelmi funkciók — **kész** (system tray + Windows-értesítések, vágólap-figyelés,
      URL drag&drop, profil import/export, duplikátum-kereső, időzített frissítés +
      Windows Feladatütemező integráció)
- [x] 11. Alkalmazásfrissítés — **kész** (aláírt Tauri updater, publikus GitHub
      release-repo [forrás privát GitLab-on], induláskori + kézi ellenőrzés,
      frissítés-banner progress-szel, portable = letöltési oldal, `scripts/release.ts`)

**🎉 A roadmap mind a 12 szakasza elkészült.** Első release: v0.9.0
(github.com/lexandro/yt-downloader).
