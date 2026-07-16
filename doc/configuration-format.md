# Konfigurációs és adatformátum — yt-downloader

> Élő dokumentum. Az összes felhasználói adat ember által olvasható, verziózható,
> exportálható és újratelepítés után visszaállítható fájlokban él. Nincs adatbázis.

## 1. Adatkönyvtár szerkezete

```
data/
  config.toml            # séma-verzió, globális beállítások, könyvtárak, profilok, sorrend
  sources/
    <library-id>.txt     # URL-listás könyvtár forrása (1 URL/sor)
  archives/
    <library-id>.txt     # yt-dlp --download-archive (végső védelmi réteg)
  cache/
    <library-id>.json    # playlist metadata cache (elveszhet, nem kritikus)
  runtime/
    state.json           # utoljára választott könyvtár, ablakméret, oszlopszélesség
    queue.json           # pillanatnyi várólista
    history.jsonl        # letöltési előzmények (soronként 1 JSON)
  backups/               # automatikus .bak és import előtti mentések
  logs/                  # naplófájlok
```

`<library-id>`: stabil, generált azonosító (pl. rövid slug + rövid random utótag),
nem a felhasználó által szerkesztett név — így átnevezésnél nem törik a fájlkötés.

## 2. Tárolási mód

- **Portable**: ha az executable mellett van `portable.flag` (vagy `--portable` kapcsoló),
  a `data/` az executable melletti könyvtárban. Minden relatív út az app-könyvtárhoz képest.
  Ha a könyvtár nem írható (pl. Program Files), érthető figyelmeztetés — nincs csendes írás.
- **Telepített**: a `data/` a Windows user app-data könyvtárában, a Tauri/Rust path API-val
  feloldva (nincs hardcode). Az UI mindig mutatja az aktuális módot; „Adatkönyvtár megnyitása".

## 3. `config.toml`

```toml
schemaVersion = 1

[global]
defaultTargetFolder = "D:\\Letoltesek"
defaultProfileId    = "music-collection"
theme               = "system"        # light | dark | system
# párhuzamosság MVP-ben: 1 aktív médiatétel; fragment-szálak külön beállítás
concurrentDownloads = 1
fragmentThreads     = 4

[toolchain]
# üres = automatikus feloldás (explicit út → app tools/ → PATH → python -m)
pythonPath = ""
ytDlpPath  = ""
ffmpegPath = ""
ffprobePath = ""

[update]
checkOnStartup = true
channel        = "stable"

# Könyvtárak sorrendje = megjelenítési és alapértelmezett feldolgozási sorrend
libraryOrder = ["lib-jazz-a1b2", "lib-esti-c3d4"]

[[libraries]]
id         = "lib-jazz-a1b2"
name       = "Jazz válogatás"
icon       = "music"
sourceType = "url-list"               # url-list | playlist
# url-list esetén a forrás a sources/<id>.txt; playlist esetén itt a playlistUrl:
# playlistUrl = "https://youtube.com/playlist?list=..."
targetFolder = "D:\\Zene\\Jazz"
profileId    = "music-collection"

  # könyvtárszintű felülírások (csak ami eltér a profiltól)
  [libraries.overrides]
  audioFormat = "mp3"

[[profiles]]
id      = "music-collection"
name    = "Zenei gyűjtemény"
builtin = true

  [profiles.settings]
  contentType   = "audio"             # audio | video
  audioFormat   = "mp3"               # mp3 | m4a | opus | original
  audioQuality  = "best"              # best | high | good | economy
  # videó ág: videoQuality = best | 2160 | 1440 | 1080 | 720 | 480 | mp4-compat | small
  filenameStyle = "index-title"       # title | index-title | artist-title | playlist-title | custom
  numbering       = true
  numberingStart  = 1
  numberingWidth  = 3                 # 3 | 4
  windowsSafeName = true
  maxFilenameLen  = 120
  album           = ""
  usePlaylistAsAlbum = false
  embedMetadata   = true
  embedThumbnail  = true
  thumbnailAsJpg  = true
  splitChapters   = false
  skipExisting    = true
  subfolderTemplate = ""
```

**Öröklési lánc**: `global` → `profile.settings` → `library.overrides`. A UI-ban jelölni kell,
mi örökölt és mi felülírt (design 06/08 képernyő).

## 4. `sources/<id>.txt`

- 1 URL soronként; üres sorok kihagyhatók; `#` kezdetű sor komment.
- A **fájl sorrendje a letöltési sorrend**; külső szerkesztővel is módosítható.
- Átrendezéskor a kommentek lehetőleg megmaradnak; az aktív letöltés nem ugrik pozíciót.

## 5. `archives/<id>.txt`

- Standard yt-dlp `--download-archive` formátum (`<extractor> <id>` soronként).
- Külön a felhasználói konfigurációtól. A playlist-cache elvesztése esetén ez véd a
  teljes újraletöltéstől.

## 6. Runtime állapot

Gyakran változó, nem-kritikus adat — **nem** írja újra a `config.toml`-t:
utoljára választott könyvtár, ablakméret, oszlopszélességek, pillanatnyi várólista,
utolsó ellenőrzések, playlist-cache, előzmények, átmeneti hibák.

## 7. Biztonságos mentés (atomi)

Minden konfigurációírás:
1. írás ideiglenes fájlba; 2. tartalom ellenőrzése (újraparse-olható-e);
3. meglévő fájl `.bak` mentése; 4. atomi csere (rename); 5. hiba esetén az utolsó
érvényes állapot marad.

Migráció: `schemaVersion` + explicit, lépésenkénti migrációk. Régi konfig betöltésnél
automatikus migrálás; **sikertelen migráció nem írja felül** az eredetit; hibás kézi
szerkesztésnél az utolsó érvényes állapot marad, érthető hibaüzenettel (és lehetőleg a
hibás sor helyével).

Kötelező tesztek: parse, serialize, round-trip, migráció, hibás konfig, hiányzó mezők,
ismeretlen új mezők, atomi mentési hiba, backup visszaállítás.

## 8. Live reload

Figyelt: `config.toml`, `sources/*.txt`. Debounce-olt figyelés; félkész mentés nem omlik
össze; új tartalom validálása alkalmazás előtt; érvénytelen fájlnál az utolsó érvényes
állapot marad; az UI jelzi a külső módosítást; ütközésnél nincs csendes felülírás
(újratöltés vagy helyi módosítás megtartása). A reload-konfliktus logika pure TS, tesztelt.

## 9. Export / import

Export ZIP alapból: `config.toml`, URL-listák, archive fájlok, egyedi profilok.
Opcionálisan: runtime állapot, playlist-cache, előzmények, naplók.
SOHA nem: cookie, hitelesítés, titkok, nagy médiafájlok.
Import: automatikus mentés import előtt, csomag- és verzióellenőrzés, konfliktuskezelés.
