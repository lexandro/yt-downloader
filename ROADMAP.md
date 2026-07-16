# ROADMAP — yt-downloader

Fázisokra bontott terv. A design-dokumentáció és a részletes prompt később érkezik;
addig csak egy minimál, üres app fut egy köszöntő üzenettel.

## Fázis 0 — Váz (kész)

- [x] Tauri v2 + Svelte 5 (SvelteKit SPA) + Bun scaffold
- [x] Architektúra-határok: tiszta `src/lib/core/*.ts`, egyetlen Tauri-határ `src/lib/ipc.ts`
- [x] Single-instance, szigorú CSP, `typecheck` + `test` parancsok

## Fázis 1 — Üres app "hello" üzenettel (jelen feladat)

- [x] `src/lib/core/greeting.ts` — tiszta köszöntő-logika + kolokált vitest teszt
- [x] `src/routes/+page.svelte` — vékony UI, csak a köszöntő megjelenítése
- [x] `bun run typecheck && bun run test` zöld

## Fázis 2+ — A design/prompt megérkezése után

A konkrét funkciók (URL-bevitel, formátum-választás, letöltés/konvertálás, haladásjelzés)
a később megadott design-dokumentáció alapján kerülnek ide. Várható sarokpontok:

- [ ] Letöltő/konvertáló CLI integráció a Rust-oldalon (`tauri-plugin-shell` sidecar vagy
      `std::process::Command`), a binárisok meglétének induláskori ellenőrzésével
- [ ] `ipc.ts` bővítése a natív képességekhez (folyamat-indítás, fájlrendszer, dialog)
- [ ] `capabilities/default.json` minimál bővítése, tételes indoklással
- [ ] Core-modulok: URL-parse/validáció, formátum-modell, feladat-állapotgép — mind tesztelve
