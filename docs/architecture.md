# Architektúra — yt-downloader

> Élő dokumentum. A cél: könyvtárközpontú, kis méretű, megbízható yt-dlp
> letöltéskezelő Windowsra. Személyes utility, nem vállalati platform.

## 1. Technológiai alap (adott, megtartva)

- **Tauri v2** (Rust héj) + **Svelte 5** (runes) + **Vite** + **TypeScript strict**.
- **SvelteKit SPA** (`adapter-static`, `ssr=false`) — a repo már erre épül, eltávolítása
  nagyobb kockázat lenne, mint amennyit ér; a prompt ezt kifejezetten engedi.
  Emiatt a javasolt `src/core`, `src/features` szerkezetet a SvelteKit `$lib`
  konvenció alá illesztjük (`src/lib/...`).
- **Bun** csomagkezelő; `bun.lock` commitolva.
- Nincs Electron, nincs nagy UI-framework, nincs ORM/DB, nincs nagy state-lib.

## 2. Rétegek — tiszta core, vékony héj

```
Rust (natív, biztonságérzékeny)
        ▲  #[tauri::command] + Tauri event
        │
   src/lib/ipc.ts   ◄── AZ EGYETLEN határ a natív oldal felé
        │           (csak ez importálhat @tauri-apps/*)
        ▼
   src/lib/core/*   ◄── tiszta TS üzleti logika (se Tauri, se Svelte, se DOM)
        │
   src/lib/state/*  ◄── Svelte 5 runes állapot (explicit, típusos)
        │
   src/lib/components, src/lib/features  ◄── vékony Svelte megjelenítés
        │
   src/routes/+page.svelte  ◄── kompozíciós gyökér
```

**Kőbe vésett szabályok:**
- A `core` modulok egyszerű bemenetből egyszerű kimenetet adnak; se `@tauri-apps/*`,
  se `svelte`, se DOM import.
- Minden `invoke`, event-feliratkozás és platformművelet **kizárólag** az `ipc.ts`-en át.
- Nincs barrel export (`index.ts` re-export tilos) — mindig közvetlen import.
- DTO-k (a natív határon átmenő shape-ek) elkülönítve a domain modellektől.

## 3. Frontend fájlszerkezet (cél)

```
src/lib/
  core/
    domain/        # Library, MediaItem, Profile, GlobalSettings, DownloadState enum
    dto/           # az ipc.ts-en átmenő nyers shape-ek (ConfigDto, ToolInfoDto, ...)
    config/        # config.toml parse / serialize / migrate (pure TS, tesztelt)
    urllist/       # sources/*.txt parse, átrendezés, dedup, komment-megőrzés
    playlist/      # playlist diff (új / letöltött / eltávolított / elérhetetlen)
    queue/         # letöltési várólista + állapotgép
    naming/        # fájlnévsablon, Windows-szűrés, sorszámozás, hossz-limit
    ytdlp/         # buildArguments, parseProgress, formatSelector, outputTemplate
    environment/   # environment state reducer (tool-státuszok)
    validation/    # URL- és útvonal-validáció
    errors/        # AppError modell + technikai→felhasználói leképezés
    text/          # centralizált magyar UI-szövegréteg (később lokalizálható)
  state/           # runes store-ok — a két központi: media (per-könyvtár
                   # médialisták, cache, metaadat) és downloads (letöltő-motor:
                   # sor, slotok, process-eventek; a media-n keresztül ír);
                   # továbbá config, libraries, environment, history, managed,
                   # clipboard, scheduler, update, log, storage, ui
  ipc.ts           # A HATÁR — szándékosan EGY fájl (csupa egysoros typed wrapper),
                   # a ~150 soros irányelv dokumentált kivétele: az auditálhatóság
                   # (mi éri el a natív oldalt) többet ér, mint a darabolás
  components/       # újrahasznált vezérlők (Icon, Button, Table, Modal, StatusChip…)
  features/
    library/  settings/  environment/  history/  log/
```

Egy fájl = egy felelősség, ~150 sor felett bontás (smell, nem kemény plafon —
kivétel: pure szöveg/típus, illetve az ipc.ts határ-fájl). Minden core-modul mellé
kolokált `*.test.ts` (vitest). Komponenstesztek: jsdom + `@testing-library/svelte`.

## 4. Rust oldal felelőssége

Csak az, ami a frontendről nem megy biztonságosan. Minden command típusos hibát ad
vissza (`AppError`-ré képezhető), kerüli az indokolatlan `unwrap()`/`expect()`-et.

Tervezett command-csoportok (tételes lista az implementation-plan.md-ben):
- **storage**: adatkönyvtár feloldása (portable.flag / `--portable` / telepített appdata),
  tárolási mód lekérése, adatkönyvtár megnyitása.
- **config/fs**: nyers fájl szöveg olvasása; **atomi** írás (temp → verify → `.bak` → rename);
  `sources/*.txt` és `archives/*.txt` írása; útvonalak debounce-olt figyelése (event).
- **process**: yt-dlp indítása **executable + argumentumlista** formában (SOHA shell string),
  stdout/stderr soronkénti streamelése eventként, folyamat-azonosító, megszakítás; app
  bezárásakor nincs árva folyamat.
- **tools**: eszközfelderítés a feloldási sorrend szerint (explicit út → app `tools/` →
  PATH → Python-modul), verzió lekérése.
- **system**: mappa/fájl megnyitása, külső URL megnyitása (opener plugin), szabad lemezterület.
- **backup**: export/import ZIP.
- **update** (MVP után): natív frissítési részek.

**Biztonság:** nincs általános shell-hozzáférés; executable-allowlist; a fájlnevek/URL-ek/
könyvtárnevek soha nem értelmeződnek újra shellként. A Tauri capability-k minimálisak és
konkrétak — tudatosan bővítjük (`capabilities/default.json`).

## 5. Konfiguráció és adattárolás

Nincs adatbázis. Minden ember által olvasható, verziózható, exportálható fájl.
Részletek: **`configuration-format.md`**. Kulcsdöntés:

- **A config *szemantikája* TS-ben él** (`core/config`): parse, validáció, migráció,
  serialize — így teljesen unit-tesztelhető (a prompt §9/§12 ezt követeli).
- **A *bájtok a lemezen* Rust-oldalon** (atomi írás, `.bak`, fájlfigyelés).
- Folyam: Rust nyers szöveget olvas → `ipc.ts` → TS parse/migrate/validate → domain;
  mentéskor TS serialize → string → Rust atomi írás.
- Formátum: **TOML** (`config.toml`), a `schemaVersion` explicit migrációkkal. TS TOML
  parser: **`smol-toml`** (kicsi, ESM, típusos, spec-követő — indoklás: méret + TS-tesztelhetőség;
  a Rust `toml` crate nem adna TS-oldali tesztelhetőséget).

## 6. Hibamodell

```ts
type AppError = {
  code: string; title: string; message: string;
  technicalDetails?: string; recoverable: boolean; suggestedAction?: string;
};
```

`core/errors` képezi a technikai hibákat (yt-dlp/FFmpeg/Python hiányzik, privát playlist,
korhatár, hálózat, nincs írásjog, lemez tele, hibás sablon/konfig, processz leállt, update
sikertelen) felhasználóbarát alakra. Naplóban technikai részlet, **de** cookie/token/teljes
érzékeny parancssor SOHA nem kerül logba.

## 7. Környezetellenőrzés (nem blokkoló UI)

Induláskor aszinkron tool-felderítés. A helyi működőképesség blokkolja **csak** a
letöltésindítást; minden más (böngészés, szerkesztés, mappanyitás) elérhető. A távoli
„van-e frissebb?" vizsgálat timeout-os, hálózati hiba nem teszi használhatatlanná a
működő helyi toolchaint. Logika: `core/environment` reducer (tesztelt), UI: `features/environment`.

## 8. Tesztelés és build

- **TS unit**: config, urllist, playlist-diff, queue, naming, ytdlp-args, progress-parser,
  environment-reducer, reload-konfliktus (vitest, `node`/`jsdom`).
- **Komponens**: felhasználó által látható viselkedés (jsdom + testing-library).
- **Rust**: path-feloldás, atomi írás, backup, argumentum-kezelés, tool-discovery, allowlist,
  cancel-állapot, útvonal-validáció.
- **Parancsok**: `bun run typecheck`, `bun run test`, `bun run build`, `cargo fmt --check`,
  `cargo clippy`, `cargo test`.
- **Build**: `build.bat` (gyors lokális exe), `bun run tauri build` (MSI + portable ZIP);
  hivatalos release GitLab CI-ből. Jelenlegi CI: frontend quality (typecheck+test) minden pushra.

## 9. Referenciák

- Design: `docs/yt-dlp könyvtári alkalmazás UI.zip` (Modernist design system, 16 képernyő) —
  a vizuális igazság forrása.
- `C:\projects\apps\mdedit`: azonos stack; minta az updater/store/process/opener pluginekhez,
  jsdom+testing-library komponensteszthez, capabilities-bővítéshez (kódot nem másolunk, mintát
  veszünk).
