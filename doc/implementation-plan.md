# Implementációs terv és MVP backlog — yt-downloader

> Élő dokumentum. A prompt 25. §-ának szakaszaira épül, a repóhoz igazítva.
> Munkamódszer szakaszonként: lépések leírása → érintett kód → kis koherens változtatások
> → tesztek → ellenőrzések (`typecheck`+`test`+`cargo`) → doksi frissítés → rövid összefoglaló.
> **Minden szakasz végén megállás felülvizsgálatra** (a felhasználó így kérte).

## Megtartandó meglévő kód

- `src-tauri/*` váz: single-instance, szigorú CSP, méret-optimalizált release profil, ikonok.
- `src/lib/ipc.ts` (bővítendő, nem újraírandó), `src/routes/+layout.ts` (`ssr=false`).
- Build/CI: `build.bat`, `.gitlab-ci.yml` (frontend quality), `svelte.config.js`, `vite.config.js`,
  `tsconfig.json` (strict), `.gitattributes` (LF + `.bat` CRLF).
- `greeting.ts` → a valódi belépő UI megjelenéséig marad; a 6. szakaszra kivezethető.

## Szakaszok

### 0. Repository- és designfelmérés — **KÉSZ** (ez a szállítmány)
`architecture.md`, `configuration-format.md`, `implementation-plan.md` (ez), `risks.md`.
Nincs még nagy implementáció. → megállás felülvizsgálatra.

### 1. Technikai alapok
- `core/domain` alaptípusok; `core/errors` (`AppError` + leképezés); `core/text` (magyar szövegréteg).
- `ipc.ts` határ kiterjesztése typed stub-okkal (még natív implementáció nélkül ott, ahol nincs kész
  Rust command); `state/` runes store-ok váza.
- Design szerinti **fő layout-váz**: chrome (címsor/menü/toolbar), sidebar, közép, státuszsor —
  statikus/mintaadatokkal, Modernist tokenekkel (`styles.css` → CSS-változók + téma).
- `components/` alapok: `Icon` (Lucide, csak a használt ikonok — méret!), `Button`, `Toolbar`,
  `StatusChip`, `Table`, `Modal`.
- Rust: alap command-váz + 1-2 valódi command (pl. `get_storage_info`, `open_data_dir`) + Rust teszt.
- Vitest zöld, komponensteszt-infra (jsdom + testing-library), CI quality zöld.
- **Kész**: üres app indul, a fő layout látszik, tesztek futnak, CI zöld, nincs valódi letöltés.

### 2. Konfiguráció, portable mód, könyvtárak
- Rust: storage mode (`portable.flag`/`--portable`/appdata), atomi írás + `.bak`, adatkönyvtár megnyitása,
  fájlfigyelés (debounce, event).
- `core/config`: TOML parse/serialize/validate/migrate (`smol-toml`), `schemaVersion=1`, migrációs keret.
- `core/urllist`: `sources/*.txt` parse/serialize (komment-megőrzés).
- Könyvtár CRUD (létrehozás/szerkesztés/másolás/törlés megerősítéssel), sorrend, célmappa-választás.
- Live config reload (`core` konfliktus-logika tesztelve). Export/import ZIP (Rust).
- **Kész**: könyvtár újraindítás után változatlan; portable/telepített mód helyes; export könnyű;
  hibás konfig nincs adatvesztés.

### 3. Environment checker és processzréteg
- Rust: tool-discovery (feloldási sorrend), verziólekérés, process spawn (exe+args), stdout/stderr
  streaming event, cancel, executable-allowlist.
- `core/environment` reducer; `features/environment` UI (10 / 10a képernyő); online freshness timeout-tal.
- **Kész**: induló ellenőrzés működik, UI nem blokkol, Letöltés gomb az ellenőrzésig tiltott (tooltip),
  hibás toolchain érthető, tesztfolyamat indítható/megszakítható.

### 4. URL-listás letöltési MVP
- `core/ytdlp`: `buildArguments`, `formatSelector`, `outputTemplate`, `parseProgress` (mind tesztelt).
- `core/naming`: fájlnévsablon, Windows-szűrés, sorszámozás, hossz-limit. `core/queue`: várólista + állapotgép
  (`pending…cancelled`, utófeldolgozási fázisokkal).
- URL-lista szerkesztő + drag&drop sorrend (16. képernyő). Zene/videó presetek, album, metadata/thumbnail,
  archive. Letöltés/cancel/retry, fájl/mappa megnyitás, állapot-visszaállítás újraindítás után.
- **Kész**: URL-listás könyvtár, sorrend módosítható, MP3 letöltés + sorszámozás + archive-védés, progress
  és utófeldolgozás látszik, hibás elem nem állítja le a sort.

### 5. Playlist és globális műveletek
- `core/playlist` diff (teljes tesztlefedettség); playlist metadata lekérés (média nélkül) + cache.
- Aktuális / kijelölt / összes könyvtár frissítése; globális összesítő (09. képernyő); csak új elemek
  várólistára; sorrend módosítható letöltés előtt; eltávolított/priváttá vált elemek kezelése.
- **Kész**: playlist-könyvtár, frissítés mutatja az újakat, csak új elemek töltődnek, globális frissítés
  egy művelettel.

### 6. MVP UI befejezése és stabilizálás
- Teljes design-átültetés (menük, kontextusmenük, detail panel, nagy settings modal — egyszerű mód,
  loading/empty/error state, keyboard nav, accessibility, lognézet 15. képernyő, sötét mód).
- Build-size riport, hibajavítás, MVP dokumentáció. Haladó mód: csak működő opciók aktívak (nincs álbeállítás).
- **MVP kész**: mindennapi használatra alkalmas; URL-lista+playlist működik; biztonságos mentés; portable;
  frissítés/új elemek; globális frissítés; Explorer-nyitás; CI zöld; Windows artifact; nincs adatvesztés,
  nincs dekoratív-only vezérlő. → megállás felülvizsgálatra.

## MVP utáni sorrend
9. Előzmények/diagnosztika · 10. Managed tools · 12. Kényelmi funkciók (előrehozva) ·
11. Alkalmazásfrissítés (Tauri updater / portable, `mdedit` minta) — a legvégén,
hogy a release-folyamat már a teljes funkciókészletre épüljön.

### 8. Párhuzamos letöltés — folyamatban
- **8/1. rész — KÉSZ (core):** `core/queue/scheduler` — `activeCount`/`totalActive`/`selectStartable`.
  Prioritás-mező a `MediaItem`-en; a scheduler a globális + könyvtárankénti limit és a prioritás
  (majd `libOrder`, majd `order`) szerint választja ki az indítandó tételeket. Teljes vitest.
- **8/2. rész — KÉSZ (engine):** a letöltő-motor egy aktívról **több párhuzamos processzre**
  (`state/downloads`). Szingletonok helyett `#slots` (process-id → tétel) + `#pendingStarts`
  (await-közbeni indítás), event-routing process-id szerint, `cancelActive` = minden aktív leállítása,
  slot-felszabaduláskor `#fillSlots` a limitig. UI: `isDownloading(libId)`/`activeTotal`. A régi
  `nextQueuedIndex`/`hasActive` kivezetve (a scheduler váltja ki). **Ismert korlát:** aktív letöltés
  alatti könyvtár-újratöltés `order` szerint címez — playlist-átrendeződésnél rossz tételre futhat
  a progress (pre-existing; későbbi part rendezi, pl. stabil kulcs szerinti routing).
- **8/3a. rész — KÉSZ (UI + engine):** globális párhuzamossági beállítás (`concurrentDownloads`,
  1–8) és **könyvtárankénti korlát** (`maxPerLibraryDownloads`, 0 = nincs külön korlát) a globális
  beállításokban; a motor `#fillSlots`-a mindkettőt betartja. **Per-tétel prioritás:** „Letöltés
  előrevétele" a médiatétel-kontextusmenüben (`bumpToFront` → a könyvtár max prioritása fölé).
- **8/3b. rész — KÉSZ (UI + engine):** **pause/resume** — `paused` állapot; `pauseQueue` (a futók
  befejeződnek, új nem indul), `resumeQueue` (feltölti a slotokat). A `#fillSlots` a `paused`-ot is
  figyeli; az explicit indítás-belépők és a `cancelActive` (hard-stop) feloldják. Toolbar és Menubar:
  Szüneteltetés ⇄ Folytatás toggle + külön Leállítás.
- **8/3c. rész — KÉSZ (UI + engine):** **drag&drop átrendezés** URL-listás könyvtárban. Tiszta
  `core/urllist/reorderUrls` (minden URL a fölötte álló kommentjeivel mozog, komment-megőrzés);
  `downloads.reorderItem` a `byLib`-et és a `sources/<id>.txt`-et is átrendezi. Csak URL-listánál és
  csak amíg nem fut letöltés (kétszeresen védve — az aktív tétel nem ugrik). `MediaTable` HTML5 drag&drop.
- **8/4. rész — KÉSZ (auto-retry):** sikertelen letöltés automatikus újrapróbálása. Tiszta
  `core/queue/failurePatch` (limiten belül vissza a sorba növelt `attempts`-szel, különben `failed`);
  `MediaItem.attempts` mező; globális `autoRetryFailed` beállítás (0 = ki). A manuális `retryFailed`
  nullázza a számlálót; globális „Sikertelenek újrapróbálása" (`retryAllFailed`) a Menüben.
  **Ütemezés** (időzített frissítés/letöltés, Windows Task Scheduler): a **12. szakaszhoz** sorolva,
  ahol a többi kényelmi/ütemezési funkcióval együtt készül.

### 9. Előzmények és diagnosztika — KÉSZ (4 részben)
- **9/1 (core + Rust):** `core/history` — `HistoryEntry`, gyár, JSONL sorosítás + toleráns
  visszaolvasás (sérült sor kimarad); Rust `read_history`/`append_history`/`clear_history`
  (`runtime/history.jsonl`, append-only); a letöltő a terminális kimeneteket rögzíti
  (completed / végleges failed / cancelled — az auto-retry köztes körei nem).
- **9/2 (UI):** `HistoryView` a placeholder helyett — kimenet-szűrő, keresés
  (cím/könyvtár/URL), státusz-chipek, fájl megnyitása, megerősített törlés.
- **9/3 (újraletöltés más formátumban):** `FormatOverride` a tételen (egyszeri),
  tiszta `applyFormatOverride` (preset rávetítés, pontos `-f` és egyedi bitráta
  semlegesítés), kontextusmenü + dialóg. Javítás: a force/formatOverride túléli az
  auto-retry visszasorolást (a kör ugyanazt a műveletet ismétli).
- **9/4 (diagnosztika):** napló „Mentés fájlba"; `core/diagnostics` — riport-szövegépítés
  + konfig-kitakarás (proxy, cookie-fájl, nyers argumentumok → `[ELREJTVE]`);
  Rust `export_support_bundle` (frontend által összeállított szövegfájlok ZIP-be,
  lapos fájlnév-validálással); Environment nézet: „Diagnosztika mentése" és
  „Support-csomag mentése". A hiányzó fájl felismerés a 4. szakasz óta él
  (`#checkMissing` + `missing` állapot + kényszerített újraletöltés).

### 10. Managed tools — KÉSZ (2 részben)
- **10/1 (Rust):** `managed.rs` — `data/tools/<eszköz>/<verzió>/` + atomi `current` marker.
  Telepítési folyamat a prompt 24. §-a szerint: letöltés (ureq, schannel-TLS) → SHA-256
  (eltérés = kemény hiba; hiányzó sidecar = próba-alapú folytatás) → ideiglenes könyvtár →
  `--version` működési próba → atomi átváltás → korábbi verzió megmarad rollbackhez.
  Források (win x64): yt-dlp GitHub release (`SHA2-256SUMS`), FFmpeg gyan.dev
  release-essentials (`.sha256`), Deno GitHub release. Node/Python szándékosan csak
  detektált rendszer-eszköz (a spec tiltja a rendszer-telepítések csendes módosítását;
  JS-runtime-nak a managed Deno a könnyű út). Felderítési sorrend bővítve:
  explicit → **managed** → tools/ laposan → PATH. Command-ok: `managed_status` /
  `managed_latest` / `managed_install` (progress-eventekkel) / `managed_activate`
  (rollback) / `managed_remove` (aktív védve). A managed eszközök nem részei a backupnak.
- **10/2 (UI):** `state/managed` store + `ToolsManagerDialog` az Environment nézetből —
  aktív verzió, frissítés-keresés, telepítés/frissítés fázis- és százalék-kijelzéssel,
  telepített verziók listája (aktiválás = rollback, törlés megerősítéssel); sikeres
  művelet után automatikus környezet-újraellenőrzés.

### 11. Alkalmazásfrissítés — KÉSZ (a legvégén)
- **Kulcs-infrastruktúra:** Tauri minisign kulcspár — a privát kulcs + jelszó a felhasználó
  kulcstárában (`E:\Mega\keys\yt-downloader-updater\`), és GitLab CI-variable-ként is
  (`TAURI_SIGNING_PRIVATE_KEY` file-típus, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` masked) —
  jövőbeli CI-buildhez. A publikus kulcs a `tauri.conf.json`-ban.
- **Terjesztés:** a forráskód PRIVÁT GitLab-on marad; a release-ek a publikus
  `github.com/lexandro/yt-downloader` repóba mennek (felhasználói döntés — később a
  forrás is odakerülhet). Endpoint: `releases/latest/download/latest.json`.
- **App-oldal:** `tauri-plugin-updater` + `tauri-plugin-process` (restart);
  induláskori ellenőrzés (`update.checkOnStartup`), kézi keresés a Súgó-menüből;
  frissítés-banner (verzió + notes + letöltési progress). **Portable módban** nincs
  csendes csere — a banner a letöltési oldalra visz (dokumentált viselkedés).
- **Release-folyamat:** `scripts/release.ts` (bun) — aláírt `tauri build`
  (`createUpdaterArtifacts`), `latest.json` összeállítás (signature + versioned URL),
  `gh release create`. Lokálisan fut; CI-sítés előkészítve a GitLab-variable-ökkel.
- **Csatornák:** egyetlen `stable` csatorna (a `update.channel` mező megvan, több
  csatorna majd akkor, ha lesz rá igény — YAGNI).

### 12. Kényelmi funkciók — KÉSZ (4 részben, a 11. elé hozva)
- **12/1 (tray + értesítések):** tálcaikon (Megnyitás / Globális frissítés / Kilépés,
  dupla katt = előhozás); bezárási viselkedés (felhasználói döntés): az X normál kilépés,
  de AKTÍV letöltésnél tálcára rejt — a letöltés nem szakad meg, egyszeri értesítés jelzi.
  Sor-vége értesítés menet-számlálókkal; `notifications` globális kapcsoló.
- **12/2 (vágólap + drag&drop):** `watchClipboard` (alapból KI) — 2 mp-es poll, másolt
  URL-nél hozzáadás-ajánló banner (automatikus hozzáadás NINCS); URL drag&drop az ablakra
  a kijelölt URL-listás könyvtárba (`dragDropEnabled:false` a HTML5-drophoz);
  `extractHttpUrls` + `appendUrls` tiszta core tesztekkel.
- **12/3 (profil-transzfer + duplikátumok):** hordozható profil-JSON export/import
  (normalizálás-alapú validálás, friss id); duplikátum-kereső (videoId-kulcs, URL-fallback,
  könyvtárak közt és belül) a Tools-menüből, hálózatmentes `primeFromCache` betöltéssel;
  a „Függőségek kezelése" menüpont az Eszközkezelőt nyitja.
- **12/4 (ütemezés):** app-on belüli időzített frissítés (`autoRefreshMinutes`, 0=ki;
  `autoRefreshDownload` az új elemek letöltéséhez); Windows Feladatütemező integráció —
  napi `schtasks`-feladat a saját exe-vel `--scheduled-refresh` flaggel, futó app mellett
  a single-instance eseményként továbbítja; a feladat léte az igazságforrás (exit code,
  nincs lokalizált output-parzolás).

### 7. Advanced settings — folyamatban (3 részre bontva)
- **7/1. rész — KÉSZ (core):** hálózat & megbízhatóság + biztonságos nyers-argumentumok.
  Új profil-mezők (mind additív, no-op alapon): `cookieSource`/`cookieBrowser`/`cookieFile`,
  `proxy`, `rateLimit`, `retries`, `sponsorBlock`, `writeSubtitles`/`subtitleLangs`/`embedSubtitles`,
  `extraArgs`. `core/args/tokenizeArgs` (idézőjel-csoportosítás, NINCS shell), `core/ytdlp/advancedArgs`,
  a `buildArguments` beépítés (egyedi argumentumok a `--no-playlist` után, URL előtt), tömb-tudatos
  `diffSettings`. Teljes vitest-lefedettség.
- **7/2. rész — KÉSZ (core):** formátum-csoport. Új mezők: `formatSelector` (pontos `-f`,
  felülírja a presetet), `videoCodec` (lágy `--format-sort`), `container` (egyesítési konténer,
  felülírja a preset merge-formátumát), `customAudioBitrate` (felülírja a hangminőségi presetet),
  `ffmpegArgs` (`--postprocessor-args ffmpeg:` — egy argv-elem, nem shell string). `formatSelector.ts`
  átdolgozva kis, tiszta függvényekre; FFmpeg-arg az `advancedArgs`-ban. Teljes vitest-lefedettség.
- **7/3a. rész — KÉSZ (UI):** haladó szekciók a könyvtár-beállítás modálban. Új
  `AdvancedSettingsFields.svelte` (formátum/hálózat-cookie/feldolgozás/egyedi argumentumok),
  „Haladó beállítások" lenyíló a `LibrarySettingsDialog`-ban (már testreszabott haladó
  beállításnál nyitva indul — `core/config/advanced-keys`), cookie-fájl tallózó, egyedi
  argumentumok textarea `tokenizeArgs`/`argsToText`-tel. Chevron ikonok az Icon-regiszterbe.
- **7/3b. rész — KÉSZ (UI):** profilkezelés. `core/profile/profile-ops` (create/duplicate/rename/
  updateSettings/delete/setDefault + `profileInUseCount`) — **beépített profilok védettek**
  (csak másolhatók), **használatban lévő profil törlése blokkolt**. Config-store metódusok,
  `ProfilesView` (a placeholder helyett), `ProfileSettingsDialog`, és az alap mezők közös
  `BasicSettingsFields` komponensbe emelve (a könyvtár- és profil-dialog is ezt használja).
  Teljes vitest-lefedettség a core-ra.

## Ellenőrzőlista minden szakasz végén
`bun run typecheck` · `bun run test` · `bun run build` · `cargo fmt --check` ·
`cargo clippy` · `cargo test` — mind zöld, mielőtt commit + push (main).
