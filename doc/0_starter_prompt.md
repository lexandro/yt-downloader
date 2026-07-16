# Feladat: könyvtárközpontú yt-dlp Windows-alkalmazás fejlesztése

Fejleszd le a repositoryban található natív Windows asztali alkalmazást.

Az alkalmazás egy személyes használatra készülő, könnyű, gyors és megbízható yt-dlp letöltéskezelő. Ne általános célú, minden yt-dlp kapcsolót megjelenítő frontend legyen, hanem kényelmes, könyvtárközpontú Windows-eszköz.

A fejlesztést jól elkülönített szakaszokra bontva végezd. Először egy valóban használható MVP készüljön el. Csak az MVP stabilizálása után jöjjenek a haladó funkciók.

Ne próbáld egyetlen nagy változtatásban megvalósítani az egész alkalmazást.

---

# 1. Kötelező technológiai alapok

Az alkalmazás technológiai alapja adott:

* Tauri v2;
* Rust natív alkalmazáshéj;
* Svelte 5 frontend;
* Vite;
* TypeScript strict mode;
* Svelte 5 runes;
* tiszta-core architektúra;
* a frontend üzleti logikája pure `.ts` modulokban;
* a Tauri és a frontend között pontosan egy frontendoldali határ: `ipc.ts`;
* Vitest unit tesztek;
* frontend CI;
* lokális fejlesztői build: `build.bat`;
* lokális release build: `tauri build`;
* hivatalos release build: GitLab CI/CD pipeline.

Ne használj SvelteKitet, hacsak a repository már eleve nem arra épül és eltávolítása nagyobb kockázat lenne.

Ne vezess be Electron-szerű, nagy méretű runtime-ot.

Ne használj nagy UI frameworköt, nagy state-management könyvtárat, ORM-et vagy adatbázist, ha ugyanaz egyszerűen megoldható Svelte 5-tel, TypeScripttel és Rusttal.

---

# 2. A munka megkezdése előtti kötelező felderítés

Mielőtt érdemi implementációba kezdesz:

1. Olvasd el a repository minden releváns dokumentációját:

   * `CLAUDE.md`;
   * `README.md`;
   * a `doc` alkönyvtár tartalma;
   * meglévő architektúra- és fejlesztési dokumentumok;
   * meglévő CI-konfiguráció;
   * `package.json`;
   * `Cargo.toml`;
   * Tauri konfigurációk;
   * meglévő tesztek.

2. Keresd meg a `doc` könyvtárban található design ZIP-fájlt.

3. Vizsgáld meg a ZIP teljes tartalmát:

   * képernyőtervek;
   * HTML/CSS prototípus;
   * design tokenek;
   * ikonok;
   * képek;
   * komponensleírások;
   * navigációs és interakciós leírások.

4. A design legyen a vizuális megvalósítás elsődleges forrása.

5. Ne másold vakon a design-generátor kódját. A vizuális rendszert és az interakciókat ültesd át tiszta, karbantartható Svelte 5 komponensekre.

6. Vizsgáld meg ezt a meglévő helyi projektet is:

```text
C:\projects\apps\mdedit
```

Különösen keresd benne:

* alkalmazásfrissítési megoldás;
* live update vagy self-update folyamat;
* portable működés;
* build script;
* GitLab pipeline;
* verziókezelés;
* konfigurációmentés;
* Tauri IPC-minta.

Ne másolj át kódot automatikusan. Először értsd meg a megoldást, majd csak a jelen projekthez illeszkedő részeket használd fel.

7. Ellenőrizd a repository jelenlegi állapotát. Meglévő működő funkciót ne törj el, és ne írj felül indokolatlanul.

8. Készíts vagy frissíts legalább három dokumentumot:

```text
doc/architecture.md
doc/implementation-plan.md
doc/configuration-format.md
```

A dokumentumok legyenek rövidek, de konkrétak és folyamatosan naprakészek.

---

# 3. Termékkoncepció

Az alkalmazás központi fogalma a **könyvtár**.

Példák:

* Jazz;
* Gyerekmesék;
* Hangoskönyvek;
* Café del Mar;
* Oktatóvideók;
* Podcastok;
* Kedvenc zenék.

Egy könyvtárnak saját forrása, célmappája, letöltési beállítása, fájlnévképzése, archívuma és szinkronizálási állapota van.

Egy könyvtár forrása pontosan az alábbiak egyike:

## URL-listás könyvtár

* Több különálló YouTube URL.
* A lista sorrendje egyben az alapértelmezett letöltési sorrend.
* A lista kézzel szerkeszthető.
* A lista drag and drop módszerrel átrendezhető.
* Több URL egyszerre beilleszthető.
* Szövegfájlból importálható és exportálható.

## Playlist-könyvtár

* Egyetlen YouTube-playlist URL.
* Frissítéskor az alkalmazás lekéri a playlist aktuális elemeit.
* Összehasonlítja azokat a már ismert és már letöltött elemekkel.
* Csak az új elemek kerülnek automatikusan letöltési várólistára.
* Az új elemek letöltési sorrendje módosítható.

---

# 4. Fő felhasználói műveletek

Az MVP legalább ezeket támogassa:

* könyvtár létrehozása;
* könyvtár szerkesztése;
* könyvtár másolása;
* könyvtár törlése megerősítéssel;
* könyvtárak sorrendjének módosítása;
* URL-lista szerkesztése;
* playlist lekérése;
* aktuális könyvtár frissítése;
* kijelölt könyvtárak frissítése;
* minden könyvtár frissítése;
* új elemek keresése;
* új elemek letöltése;
* aktuális könyvtár letöltéseinek indítása;
* minden könyvtár várólistájának indítása;
* letöltési sorrend módosítása;
* aktív letöltés megszakítása;
* hibás letöltés újrapróbálása;
* várólistaelem kihagyása;
* könyvtár célmappájának megnyitása Windows Fájlkezelőben;
* letöltött fájl megnyitása;
* forrás YouTube-oldalának megnyitása;
* beállítások exportálása;
* beállítások importálása;
* alkalmazás adatkönyvtárának megnyitása.

---

# 5. MVP letöltési beállítások

Az első verzió ne próbálja lefedni a yt-dlp minden opcióját.

Egy könyvtár alapbeállításai:

## Tartalomtípus

* Zene / csak hang
* Videó

## Hang

* MP3
* M4A
* Opus
* Eredeti hangformátum

Minőségi presetek:

* Legjobb
* Kiváló
* Jó
* Takarékos

## Videó

* Legjobb
* Maximum 2160p
* Maximum 1440p
* Maximum 1080p
* Maximum 720p
* Maximum 480p
* Kompatibilis MP4
* Kis fájlméret

## Fájlnév

* csak cím;
* sorszám és cím;
* előadó és cím;
* playlist index és cím;
* egyedi, de strukturált sablon.

## További alapbeállítások

* sorszámozás be/ki;
* kezdő sorszám;
* három- vagy négyjegyű számozás;
* Windows-kompatibilis fájlnév;
* maximális fájlnévhossz;
* album neve;
* playlist neve legyen az album;
* metaadatok beágyazása;
* thumbnail beágyazása;
* thumbnail JPG-re konvertálása;
* fejezetek külön fájlokra bontása;
* már letöltött elemek kihagyása;
* célmappa;
* könyvtáron belüli alkönyvtár-sablon.

A felhasználói felület emberileg érthető neveket használjon. Ne jelenítsen meg nyers yt-dlp argumentumokat az egyszerű módban.

---

# 6. Tiszta frontend-architektúra

A frontend üzleti logikája ne Svelte-komponensekben legyen.

Ajánlott szerkezet:

```text
src/
  app/
  components/
  features/
    libraries/
    downloads/
    settings/
    environment/
    history/
  core/
    domain/
    use-cases/
    config/
    queue/
    naming/
    playlist/
    validation/
    ytdlp/
  state/
  ipc.ts
```

## Követelmények

* A `core` modulok ne importáljanak Svelte-, DOM- vagy Tauri-API-t.
* A pure modulok egyszerű bemenetből egyszerű kimenetet állítsanak elő.
* Minden Tauri `invoke`, Tauri event subscription és platformművelet kizárólag az `ipc.ts` fájlon keresztül történjen.
* Egyetlen más frontendfájl se importáljon közvetlenül `@tauri-apps/*` csomagot.
* A Svelte-komponensek fő feladata a megjelenítés és a felhasználói interakció továbbítása legyen.
* Használj Svelte 5 runes szintaxist.
* Kerüld a globális, nehezen követhető mutable state-et.
* Az alkalmazásállapot legyen explicit és típusos.
* A DTO-k legyenek elkülönítve a domain modellektől.

Az `ipc.ts` biztosítson típusos függvényeket, például:

```ts
getStorageInfo()
loadConfiguration()
saveConfiguration()
watchConfiguration()
checkEnvironment()
scanLibrary()
startDownload()
cancelDownload()
openDirectory()
openFile()
openExternalUrl()
exportBackup()
importBackup()
checkForAppUpdate()
```

A pontos API-t a tényleges igények szerint tervezd meg, de ne engedd, hogy a Tauri-határ szétterüljön a frontendben.

---

# 7. Rust oldal feladata

A Rust réteg feleljen a natív és biztonságérzékeny műveletekért:

* alkalmazásadat-könyvtár feloldása;
* portable mód felismerése;
* fájlok atomi olvasása és írása;
* fájlrendszer-figyelés;
* konfiguráció biztonsági mentése;
* folyamatok indítása;
* folyamatok megszakítása;
* stdout és stderr streamelése;
* yt-dlp, Python, pip, FFmpeg és más eszközök felderítése;
* Windows Fájlkezelő megnyitása;
* külső URL megnyitása;
* lemezterület ellenőrzése;
* export és import;
* alkalmazásfrissítés natív részei.

Ne adj általános shell-hozzáférést a frontendnek.

Ne építs parancsot egyetlen shell stringként.

Tilos:

```text
cmd.exe /c <összefűzött felhasználói szöveg>
```

A folyamatokat executable + argumentumlista formában indítsd.

A fájlnevek, URL-ek, könyvtárnevek és albumnevek soha ne kerüljenek shellként újraértelmezésre.

A Tauri capability-k legyenek minimálisak és konkrétak.

A Rust commandok:

* ne használjanak indokolatlan `unwrap()` vagy `expect()` hívást;
* adjanak vissza típusos, frontend számára értelmezhető hibát;
* logolják a technikai részleteket;
* a felhasználói UI számára külön érthető hibaüzenetet biztosítsanak.

---

# 8. Konfiguráció és adattárolás

Ne használj SQLite-ot vagy más adatbázist az MVP-ben.

Az összes felhasználó által létrehozott könyvtár és beállítás legyen egyszerűen:

* menthető;
* másolható;
* verziókövethető;
* exportálható;
* újratelepítés után visszaállítható;
* szükség esetén kézzel is olvasható.

## Javasolt adatszerkezet

```text
data/
  config.toml
  sources/
    <library-id>.txt
  archives/
    <library-id>.txt
  cache/
    <library-id>.json
  runtime/
    state.json
    queue.json
    history.jsonl
  backups/
  logs/
```

### `config.toml`

Tartalmazza:

* konfigurációs séma verzióját;
* globális beállításokat;
* könyvtárak definícióit;
* könyvtárak sorrendjét;
* profilokat;
* könyvtárszintű felülírásokat;
* alkalmazásfrissítési beállításokat;
* toolchain beállításokat.

A TOML helyett csak akkor válassz YAML-t vagy más ember által olvasható formátumot, ha a repositoryban már van erre jól bevált, karbantartott megoldás. A választást dokumentáld.

### URL-listák

Az URL-listás könyvtárak forrása külön szövegfájlban legyen:

```text
sources/<library-id>.txt
```

Formátum:

* egy URL soronként;
* az üres sorok figyelmen kívül hagyhatók;
* `#` kezdetű sor lehet megjegyzés;
* a fájl sorrendje a letöltési sorrend;
* külső szövegszerkesztővel is módosítható.

### Letöltési archívum

Minden könyvtár kapjon saját yt-dlp-kompatibilis archive fájlt:

```text
archives/<library-id>.txt
```

Az archívumot ne keverd össze a felhasználói konfigurációval.

### Runtime állapot

A gyakran változó adatok ne írják újra folyamatosan a teljes konfigurációt.

Külön runtime állapotba kerüljön:

* utoljára kiválasztott könyvtár;
* ablakméret;
* oszlopszélességek;
* pillanatnyi várólista;
* utolsó ellenőrzések;
* playlist cache;
* letöltési előzmények;
* átmeneti hibák.

---

# 9. Biztonságos mentés

Minden konfigurációírás legyen atomi:

1. írás ideiglenes fájlba;
2. tartalom ellenőrzése;
3. meglévő fájl `.bak` mentése;
4. atomi csere, ahol lehetséges;
5. hiba esetén az utolsó érvényes konfiguráció megtartása.

Követelmények:

* legyen `schemaVersion`;
* legyenek explicit migrációk;
* régebbi konfiguráció betöltése automatikusan migrálható legyen;
* sikertelen migráció ne írja felül az eredeti fájlt;
* hibás kézi szerkesztés esetén az alkalmazás tartsa meg az utolsó érvényes állapotot;
* mutasson érthető hibaüzenetet és a hibás sor helyét, ha lehetséges.

Készíts teszteket legalább:

* konfiguráció parse;
* serialize;
* round-trip;
* migráció;
* hibás konfiguráció;
* hiányzó mezők;
* ismeretlen új mezők;
* atomi mentési hiba;
* backup visszaállítás.

---

# 10. Portable és telepített mód

Az alkalmazás két tárolási módban működjön.

## Telepített mód

Az alkalmazás a Windows felhasználói alkalmazásadat-könyvtárában tárolja az adatokat.

A pontos elérési utat a Tauri/Rust path API-val oldd fel, ne hardcode-old.

## Portable mód

A portable csomag tartalmazzon egy jelzőfájlt, például:

```text
portable.flag
```

Ha ez az executable mellett megtalálható:

```text
AppFolder/
  AppName.exe
  portable.flag
  data/
  tools/
```

akkor az alkalmazás minden saját beállítását az executable melletti `data` könyvtárban tárolja.

További követelmények:

* opcionálisan támogatható `--portable` kapcsoló;
* az UI egyértelműen mutassa az aktuális tárolási módot;
* legyen „Adatkönyvtár megnyitása” funkció;
* legyen „Átváltás portable módra” vagy dokumentált migrálási folyamat;
* ha az executable könyvtára nem írható, jelenjen meg érthető figyelmeztetés;
* Program Files alatt ne próbáljon csendben írni az executable mellé;
* portable módban minden relatív elérési út az alkalmazás könyvtárához képest oldódjon fel.

A portable változat elsődlegesen **portable ZIP-csomag** legyen, ne erőltesd, hogy minden függőség egyetlen EXE-be kerüljön.

A kis alkalmazás-EXE és a teljes portable csomag méretét külön kezeld.

---

# 11. Export és visszaállítás

Az MVP-ben legyen:

* Beállítások exportálása;
* Beállítások importálása;
* automatikus mentés import előtt;
* az importálandó csomag ellenőrzése;
* konfliktuskezelés;
* konfiguráció verziójának ellenőrzése.

Az exportált backup ZIP alapértelmezésben tartalmazza:

* `config.toml`;
* URL-listák;
* archive fájlok;
* egyedi profilok.

Opcionálisan tartalmazhatja:

* runtime állapot;
* playlist cache;
* letöltési előzmények;
* naplók.

Alapértelmezésben ne exportáljon:

* cookie-kat;
* hitelesítési adatokat;
* titkokat;
* nagy letöltött médiafájlokat.

---

# 12. Live config reload

A konfiguráció és az URL-listák külső szerkesztése támogatott legyen.

Figyeld:

```text
config.toml
sources/*.txt
```

Követelmények:

* debounce-olt fájlrendszer-figyelés;
* félkész fájlmentés ne okozzon összeomlást;
* új tartalom validálása alkalmazás előtt;
* érvénytelen fájl esetén az utolsó érvényes állapot maradjon aktív;
* az UI mutassa, ha külső módosítás történt;
* ütközés esetén ne írja felül csendben a külső változtatást;
* legyen lehetőség újratöltésre vagy a helyi módosítás megtartására.

A reload üzleti logikája legyen pure TypeScript modulokkal tesztelhető.

---

# 13. Toolchain és környezetellenőrzés

Az alkalmazás induláskor aszinkron módon ellenőrizze a letöltési környezetet.

Ellenőrizendő:

* Python;
* pip;
* yt-dlp executable;
* yt-dlp Python-modul;
* FFmpeg;
* FFprobe;
* Node;
* Deno;
* célkönyvtárak írhatósága;
* portable adatkönyvtár írhatósága;
* internetkapcsolat, amikor online verzióellenőrzés szükséges.

## Feloldási sorrend

Eszköz keresésekor:

1. felhasználó által explicit beállított elérési út;
2. alkalmazás saját `tools` könyvtára;
3. PATH;
4. Python-modul, ha az adott eszköz így futtatható.

Ne hardcode-old például ezt:

```text
C:\Python312\python.exe
```

A konkrét elérési út konfigurálható legyen.

## Indulási viselkedés

Amíg az ellenőrzés fut:

* a teljes UI használható;
* könyvtárak böngészhetők;
* beállítások szerkeszthetők;
* URL-listák módosíthatók;
* mappák megnyithatók;
* előzmények megtekinthetők;
* csak a tényleges letöltésindítás legyen letiltva.

Az UI mutassa:

```text
A letöltési környezet ellenőrzése folyamatban…
```

A Letöltés gomb tooltipje magyarázza meg, miért tiltott.

## Blokkolás szabálya

A helyi működőképesség ellenőrzése blokkoló.

A távoli „van-e frissebb verzió?” vizsgálat:

* kapjon ésszerű timeoutot;
* ne blokkolja korlátlan ideig az alkalmazást;
* hálózati hiba esetén ne tegye használhatatlanná a működő helyi toolchaint;
* mutasson „Nem sikerült ellenőrizni” állapotot.

A felhasználó külön lássa:

* megtalált verzió;
* legfrissebb ismert verzió;
* elérési út;
* forrás;
* kötelező vagy opcionális komponens;
* használható vagy hibás állapot;
* javasolt művelet.

## MVP toolchain stratégia

Az MVP elsődlegesen meglévő rendszereszközöket és alkalmazás melletti eszközöket használjon.

Ne ágyazd be a Rust executable-be:

* Pythont;
* FFmpeg-et;
* Node-ot;
* Denót;
* yt-dlp-t.

Ezek külön toolként vagy sidecarként kezelhetők.

A későbbi fázisban jöhet „Managed tools” funkció, amely az alkalmazás `tools` könyvtárába tölti és verziózza a szükséges komponenseket.

---

# 14. yt-dlp processzkezelés

A yt-dlp integráció ne a normál konzolkimenet törékeny szövegfeldolgozására épüljön.

Használj gépi feldolgozásra alkalmas kimenetet:

* strukturált metadata lekérés;
* egyértelmű progress template;
* soronkénti események;
* saját prefixek;
* stabil parser.

Az argumentumépítés pure TypeScript modul legyen.

Például:

```text
core/ytdlp/buildArguments.ts
core/ytdlp/parseProgress.ts
core/ytdlp/formatSelector.ts
core/ytdlp/outputTemplate.ts
```

Az argumentumépítő bemenete típusos domain objektum legyen, kimenete string argumentumlista:

```ts
type BuiltCommand = {
  executableMode: 'direct' | 'python-module';
  executable: string;
  args: string[];
};
```

Ne állítson elő shell stringet.

## Letöltési folyamat állapotai

Legalább:

* pending;
* resolving;
* queued;
* downloading;
* postProcessing;
* writingMetadata;
* completed;
* skipped;
* failed;
* cancelled.

A 100%-os hálózati letöltés után az UI mutassa az utófeldolgozást is.

## Megszakítás

* minden aktív processzhez tartozzon azonosító;
* a Rust réteg tartsa nyilván a child processzt;
* megszakításkor a megfelelő processz álljon le;
* az alkalmazás bezárásakor ne maradjanak árva folyamatok;
* a részben letöltött fájlok kezelése legyen konzisztens;
* az újraindítható letöltések működjenek.

## MVP párhuzamosság

Az MVP-ben egyszerre egy aktív médiatétel töltődjön.

A yt-dlp belső fragment-párhuzamossága külön beállítás lehet.

A több egyidejű médiatétel letöltése csak a későbbi bővítési fázisban készüljön el.

---

# 15. Playlist-felderítés

Playlist frissítésekor:

1. kérd le a playlist könnyített metadata-listáját;
2. ne tölts le médiát a vizsgálat során;
3. képezd le az elemeket stabil videoazonosítóra;
4. hasonlítsd össze:

   * korábbi cache;
   * könyvtár archive fájl;
   * jelenlegi playlist;
5. jelöld:

   * új;
   * már letöltött;
   * eltávolított;
   * elérhetetlen;
   * megváltozott elemeket;
6. csak az új, letölthető elemeket tedd várólistára.

Az összehasonlítás pure TypeScript függvény legyen, teljes tesztlefedettséggel.

A playlist cache elvesztése ne okozza minden elem újraletöltését. A letöltési archive legyen a végső védelmi réteg.

---

# 16. URL-lista viselkedése

Az URL-lista sorrendje elsődleges adat.

Ha a felhasználó átrendezi az elemeket az UI-ban:

* frissüljön a hozzá tartozó `sources/<id>.txt`;
* a kommentek lehetőleg maradjanak meg;
* az aktív letöltés ne ugorjon át másik pozícióba;
* a még nem indult várólista igazodjon az új sorrendhez;
* ne induljon el automatikusan új letöltés pusztán a sorrend módosítása miatt.

Tömeges beillesztéskor:

* normalizáld a sortöréseket;
* hagyd figyelmen kívül az üres sorokat;
* jelezd a duplikált URL-eket;
* ne töröld automatikusan a duplikációt felhasználói visszajelzés nélkül.

---

# 17. UI-integráció

A `doc` könyvtárban lévő design ZIP vizuális rendszerét valósítsd meg.

Kötelező elvek:

* valódi Windows desktop elrendezés;
* felső menüsor;
* toolbar;
* bal oldali könyvtárlista;
* középső részletes tartalom;
* opcionális jobb oldali részletező panel;
* alsó állapotsor;
* nagy beállítási ablakok;
* összetett beállításoknál legalább az ablak 70–80%-át használó modal vagy teljes nézet;
* ne legyen mobilos, keskeny elrendezés;
* ne zsúfold kisméretű kártyákba az összes funkciót;
* ne használj apró betűméretet;
* a fő műveleteknél ikon és szöveg együtt jelenjen meg.

Az alkalmazás elsődleges nyelve magyar legyen.

A szövegek ne legyenek szétszórva hardcode-olva. Legyen centralizált UI-szövegréteg, amely később lokalizálható.

## Fő nézet

A fő nézet legalább:

* könyvtárlista;
* könyvtár fejléc;
* forráslista vagy playlist-elemek;
* várólista;
* állapotok;
* progress;
* Frissítés;
* Új elemek letöltése;
* Megnyitás Fájlkezelőben;
* Beállítások.

## Beállítások

Legyen külön:

* Globális beállítások;
* Könyvtár beállításai;
* Egyszerű mód;
* Haladó mód.

Az MVP-ben a haladó mód megjelenhet előkészített, részben korlátozott felületként, de csak működő opció legyen aktív.

Ne építs „álbeállításokat”, amelyek vizuálisan működnek, de nincsenek bekötve.

---

# 18. Hibatípusok

A technikai hibákat képezd le felhasználóbarát hibákra.

Legalább:

* yt-dlp nem található;
* FFmpeg nem található;
* Python nem található;
* hibás Python-konfiguráció;
* nem támogatott URL;
* videó nem érhető el;
* privát playlist;
* bejelentkezés szükséges;
* korhatáros tartalom;
* hálózati hiba;
* nincs írási jogosultság;
* elfogyott lemezterület;
* hibás fájlnévsablon;
* hibás konfiguráció;
* processz váratlanul leállt;
* update-ellenőrzés sikertelen.

A hibaobjektum tartalmazzon:

```ts
type AppError = {
  code: string;
  title: string;
  message: string;
  technicalDetails?: string;
  recoverable: boolean;
  suggestedAction?: string;
};
```

A naplóban legyen technikai részlet, de:

* ne logolj cookie-t;
* ne logolj hitelesítési tokent;
* ne logolj teljes érzékeny parancssort;
* a felhasználói könyvtárneveket és fájlutakat csak indokoltan jelenítsd meg.

---

# 19. Tesztstratégia

## Kötelező TypeScript unit tesztek

* konfiguráció parse és serialize;
* konfigurációmigráció;
* könyvtár létrehozása;
* könyvtár másolása;
* könyvtársorrend;
* URL-lista parse;
* URL-lista átrendezése;
* playlist diff;
* új elemek felismerése;
* archive összevetés;
* letöltési várólista;
* várólista-átrendezés;
* fájlnévképzés;
* Windows fájlnév-szűrés;
* sorszámozás;
* yt-dlp argumentumépítés;
* formátumválasztás;
* progress parser;
* environment state reducer;
* külső config reload konfliktus.

## Svelte-komponenstesztek

Legalább:

* könyvtár kiválasztása;
* Letöltés gomb tiltott állapota environment check alatt;
* könyvtár létrehozása;
* URL hozzáadása;
* várólista-átrendezés;
* hibaállapot;
* beállítások mentése.

A tesztek a felhasználó által látható viselkedést vizsgálják, ne belső implementációs részleteket.

## Rust tesztek

Legalább:

* portable path resolution;
* installed path resolution;
* atomi fájlírás;
* backup;
* processzargumentum-kezelés;
* tool discovery;
* executable allowlist;
* processzmegszakítási állapot;
* fájlút-validáció.

Minden fázis végén fusson:

```text
npm run check
npm run test
npm run build
cargo fmt --check
cargo clippy
cargo test
```

A meglévő repository scriptekhez igazítsd a pontos parancsokat.

---

# 20. GitLab CI/CD

A GitLab repository pipeline-ja a hivatalos build és release forrása.

Először vizsgáld meg a meglévő:

```text
.gitlab-ci.yml
```

fájlt, runner tageket, include-okat és release-folyamatot.

Ne feltételezz runner taget vagy executor típust.

## Minimum pipeline

### Frontend quality job

* dependency install lockfile alapján;
* TypeScript/Svelte check;
* Vitest;
* frontend production build;
* cache helyes használata.

### Rust quality job

* format check;
* clippy;
* unit tests.

### Windows build job

Windows runneren:

* frontend dependency install;
* Rust toolchain;
* Tauri build;
* Windows executable;
* NSIS vagy MSI installer a repository döntése szerint;
* portable ZIP elkészítése;
* build artifactok feltöltése.

### Release job

Csak verziótag esetén, például:

```text
v1.2.3
```

* ellenőrizze a verziók konzisztenciáját;
* használja a Windows build artifactokat;
* hozza létre a GitLab Release-t;
* tegye elérhetővé:

  * installer;
  * portable ZIP;
  * checksum;
  * release notes;
  * később updater signature és metadata.

Ne készíts release-t minden branch buildből.

A release pipeline legyen reprodukálható és ne függjön a fejlesztői géptől.

---

# 21. Lokális build

A repository gyökerében legyen karbantartható:

```text
build.bat
```

Feladata:

* ellenőrizze az alapvető buildfüggőségeket;
* telepítse a frontend dependency-ket csak szükség esetén;
* futtassa az ellenőrzéseket;
* készítsen lokális Tauri release buildet;
* írja ki egyértelműen az elkészült artifactok helyét;
* hiba esetén megfelelő exit code-dal álljon le.

Ne tartalmazzon gépspecifikus abszolút elérési utat.

A lokális build csak kényelmi funkció. A hivatalos release továbbra is GitLab CI-ből készüljön.

---

# 22. Méretoptimalizálás

Az alkalmazás maradjon kis méretű személyes utility.

Követelmények:

* ne csomagolj be Pythont az alkalmazás executable-be;
* ne csomagolj be FFmpeg-et az executable-be;
* ne használj Electron runtime-ot;
* kerüld a nagy ikon- és UI-csomagokat;
* ne importálj teljes utility libraryt néhány függvényért;
* frontend dependency hozzáadásakor indokold annak szükségességét;
* ellenőrizd a production frontend bundle méretét;
* ellenőrizd a Rust executable méretét;
* a külső toolokat külön méretként dokumentáld.

Hozz létre egyszerű build-size riportot:

```text
Application EXE
Frontend assets
Installer
Portable ZIP
Bundled/managed tools
```

Ne optimalizálj olvashatatlan kód árán, de ne engedj indokolatlan méretnövekedést.

---

# 23. Alkalmazásfrissítés – MVP utáni fázis

Az alkalmazásfrissítés ne legyen az MVP első implementációs feladata.

Az MVP stabilizálása után:

1. vizsgáld meg a `C:\projects\apps\mdedit` frissítési megoldását;
2. dokumentáld, hogy az:

   * Tauri updater;
   * saját updater;
   * GitLab release;
   * egyéb mechanizmus;
3. válaszd ki a jelen alkalmazáshoz biztonságos megoldást.

## Telepített változat

Elsődlegesen a hivatalos Tauri updater megoldását használd:

* aláírt updater artifact;
* publikus ellenőrzőkulcs az alkalmazásban;
* privát aláírókulcs csak védett GitLab CI változóként;
* statikus update metadata;
* GitLab release assetek;
* verzióellenőrzés;
* letöltési progress;
* telepítés;
* újraindítás.

Titkos kulcs soha ne kerüljön a repositoryba.

## Portable változat

A portable frissítést külön kezeld.

Ne írj felül futó executable-t kockázatos módon.

Lehetséges biztonságos folyamat:

1. új portable ZIP letöltése;
2. signature vagy checksum ellenőrzése;
3. kibontás staging könyvtárba;
4. alkalmazás bezárása;
5. kis updater helper végzi a fájlcserét;
6. konfiguráció és `data` könyvtár megőrzése;
7. új verzió indítása;
8. sikertelenség esetén rollback.

Ha az `mdedit` projektben már van bevált és tesztelt megoldás, azt részesítsd előnyben.

Az első portable-update iteráció lehet:

* frissítés észlelése;
* release megnyitása;
* csomag letöltése;

és csak később jöjjön az automatikus cserélés.

---

# 24. Külső toolok frissítése – MVP utáni fázis

Az alkalmazás saját frissítése és a yt-dlp/FFmpeg frissítése két külön rendszer legyen.

## System tool mód

* csak ellenőrizze a verziót;
* mutassa az elérési utat;
* ne módosítsa csendben a rendszer Python-telepítését;
* ne futtasson automatikusan globális `pip install --upgrade` parancsot;
* frissítés csak explicit felhasználói műveletre történjen.

## Managed tool mód

Későbbi funkcióként:

```text
data/tools/
  yt-dlp/
    <version>/
  ffmpeg/
    <version>/
  deno/
    <version>/
```

Frissítési folyamat:

1. új verzió letöltése;
2. checksum ellenőrzése;
3. ideiglenes könyvtár;
4. működési próba;
5. aktív verzió atomi átváltása;
6. korábbi verzió megtartása rollbackhez.

A managed tools ne kerüljenek bele a `config.toml` backupba, csak újra letölthető állapotként legyenek nyilvántartva.

---

# 25. Fejlesztési szakaszok

## 0. szakasz – Repository- és designfelmérés

Feladatok:

1. repository feltérképezése;
2. design ZIP megvizsgálása;
3. `mdedit` projekt releváns megoldásainak megvizsgálása;
4. jelenlegi CI felmérése;
5. architektúradokumentum;
6. implementációs terv;
7. kockázatok és nyitott kérdések listája.

Kimenet:

* nincs még nagy implementáció;
* konkrét fájlstruktúra;
* konkrét MVP backlog;
* megtartandó meglévő kód felsorolása.

A szakasz végén állj meg rövid felülvizsgálatra.

---

## 1. szakasz – Technikai alapok

Feladatok:

1. Svelte 5 + Tauri v2 projekt stabilizálása;
2. strict TypeScript;
3. frontend core struktúra;
4. egyetlen `ipc.ts` határ;
5. alap Tauri command rendszer;
6. typed error modell;
7. Vitest;
8. alap Rust tesztelés;
9. frontend quality CI;
10. Windows build job alapja;
11. `build.bat`.

Kész definíciója:

* üres alkalmazás indul;
* design szerinti fő layout látható;
* frontend és Rust tesztek futnak;
* CI quality jobok zöldek;
* nincs még valódi letöltés.

---

## 2. szakasz – Konfiguráció, portable mód és könyvtárak

Feladatok:

1. storage mode;
2. `portable.flag`;
3. installed data directory;
4. `config.toml`;
5. schema version;
6. atomi mentés;
7. backup;
8. konfigurációmigráció;
9. URL-lista fájlok;
10. könyvtár CRUD;
11. könyvtársorrend;
12. célmappa kiválasztása;
13. adatkönyvtár megnyitása;
14. live config reload;
15. export/import.

Kész definíciója:

* létrehozott könyvtár újraindítás után változatlan;
* portable módban minden adat az EXE mellett van;
* telepített módban a megfelelő user data könyvtárban van;
* a teljes beállítás könnyen exportálható;
* hibás konfiguráció nem okoz adatvesztést.

---

## 3. szakasz – Environment checker és processzréteg

Feladatok:

1. tool discovery;
2. Python/pip/yt-dlp ellenőrzés;
3. FFmpeg/FFprobe ellenőrzés;
4. Node/Deno ellenőrzés;
5. verziók lekérése;
6. online freshness check timeouttal;
7. environment state UI;
8. process spawn;
9. stdout/stderr streaming;
10. process cancellation;
11. Tauri eventek az `ipc.ts` határon;
12. biztonsági allowlist.

Kész definíciója:

* induláskor működik az ellenőrzés;
* a UI nem blokkol;
* letöltés gomb az ellenőrzés végéig tiltott;
* hibás toolchain érthetően megjelenik;
* tesztfolyamat indítható és megszakítható.

---

## 4. szakasz – URL-listás letöltési MVP

Feladatok:

1. URL-lista parse;
2. lista szerkesztése;
3. drag and drop sorrend;
4. metadata lekérés;
5. várólista;
6. pure yt-dlp argumentumépítő;
7. progress parser;
8. zene és videó presetek;
9. fájlnévképzés;
10. sorszámozás;
11. album;
12. metadata és thumbnail;
13. archive;
14. letöltés;
15. cancel;
16. retry;
17. open file/folder;
18. állapot-visszaállítás újraindítás után.

Kész definíciója:

* URL-listás Jazz könyvtár létrehozható;
* URL-ek sorrendje módosítható;
* MP3 letöltés működik;
* fájlok sorszámozva jönnek létre;
* archive miatt nem töltődnek le újra;
* progress és utófeldolgozás látható;
* hibás elem nem állítja le végleg a teljes sort.

---

## 5. szakasz – Playlist és globális műveletek

Feladatok:

1. playlist metadata lekérése;
2. playlist cache;
3. diff;
4. új elemek felismerése;
5. új elemek áttekintése;
6. aktuális könyvtár frissítése;
7. kijelölt könyvtárak frissítése;
8. minden könyvtár frissítése;
9. új elemek globális letöltése;
10. globális progress;
11. playlist várólista-sorrend;
12. eltávolított vagy priváttá vált elemek kezelése.

Kész definíciója:

* playlist-könyvtár létrehozható;
* frissítés megmutatja az új elemeket;
* csak az új elemek töltődnek le;
* minden könyvtár egyetlen művelettel frissíthető;
* a felhasználó letöltés előtt módosíthatja a sorrendet.

---

## 6. szakasz – MVP UI befejezése és stabilizálás

Feladatok:

1. design ZIP teljes vizuális átültetése;
2. menüsor;
3. toolbar;
4. sidebar;
5. részletes lista;
6. jobb oldali detail panel;
7. nagy settings modal;
8. Basic settings;
9. loading és empty state;
10. hibaállapot;
11. keyboard navigation;
12. kontextusmenük;
13. magyar szövegek;
14. accessibility;
15. lognézet;
16. build-size riport;
17. hibajavítás;
18. MVP dokumentáció.

MVP kész definíciója:

* mindennapi használatra alkalmas;
* URL-lista és playlist működik;
* konfiguráció biztonságosan mentődik;
* portable mód működik;
* frissítés és új elemek letöltése működik;
* globális frissítés működik;
* mappák Explorerben megnyithatók;
* CI zöld;
* Windows artifact elkészül;
* nincs ismert adatvesztési hiba;
* nincs nem működő, csak dekoratív vezérlő.

Az MVP elkészülése után állj meg felülvizsgálatra.

---

# 26. MVP utáni bővítési sorrend

## 7. szakasz – Advanced settings

* pontos formátumválasztó;
* kodekpreferencia;
* konténer;
* egyedi bitráta;
* feliratok;
* fejezetidő-intervallum;
* SponsorBlock;
* cookie-forrás;
* proxy;
* sebességkorlát;
* retry policy;
* egyedi yt-dlp argumentumok;
* egyedi FFmpeg argumentumok;
* beállításöröklés;
* profilok.

A nyers argumentumok se legyenek shell stringként futtatva.

## 8. szakasz – Párhuzamos letöltés és fejlett várólista

* több aktív médiatétel;
* könyvtárankénti limit;
* globális limit;
* prioritás;
* pause/resume;
* drag and drop;
* ütemezés;
* sikertelenek automatikus retry policy-je.

## 9. szakasz – Előzmények és diagnosztika

* részletes history;
* hiányzó fájl felismerése;
* újraletöltés más formátumban;
* log export;
* environment diagnostics;
* support bundle érzékeny adatok nélkül.

## 10. szakasz – Managed tools

* yt-dlp letöltése;
* FFmpeg kezelése;
* Deno/Node kezelése;
* verziózott tool könyvtárak;
* rollback;
* tool update UI.

## 11. szakasz – Alkalmazásfrissítés

* GitLab release;
* aláírt Tauri updater;
* portable update;
* update csatornák;
* release notes;
* rollback.

## 12. szakasz – Kényelmi funkciók

* Windows értesítések;
* system tray;
* ütemezett könyvtárfrissítés;
* Windows Task Scheduler integráció;
* clipboard figyelés;
* URL drag and drop;
* profil import/export;
* duplikált média felismerése.

---

# 27. Munkamódszer

Minden fejlesztési szakaszban:

1. először írd le röviden a megvalósítandó lépéseket;
2. vizsgáld meg a kapcsolódó meglévő kódot;
3. készíts kis, koherens változtatásokat;
4. írj teszteket az üzleti logikához;
5. futtasd a releváns ellenőrzéseket;
6. javíts minden regressziót;
7. frissítsd a dokumentációt;
8. adj rövid összefoglalót:

   * mi készült el;
   * mely fájlok változtak;
   * milyen tesztek futottak;
   * mi maradt hátra;
   * milyen ismert kompromisszum van.

Ne hagyj hátra:

* kommentben kikapcsolt félkész implementációt;
* `TODO`-val helyettesített kritikus funkciót;
* működés nélküli UI-elemet;
* nem kezelt Promise rejectiont;
* `console.log` alapú production naplózást;
* figyelmen kívül hagyott TypeScript hibát;
* indokolatlan `any` típust;
* failing tesztet.

Ne módosíts egyszerre olyan fájlokat, amelyek nem tartoznak az aktuális szakaszhoz.

Ne töröld vagy generáld újra a teljes projektet csak azért, mert egyszerűbb lenne nulláról kezdeni.

---

# 28. Döntési elvek

Ha több technikai megoldás közül kell választani, ebben a sorrendben optimalizálj:

1. adatbiztonság;
2. egyszerű visszaállíthatóság;
3. megbízhatóság;
4. tiszta architektúra;
5. könnyű tesztelhetőség;
6. egyszerű használat;
7. kis alkalmazásméret;
8. teljesítmény;
9. funkciók száma.

Ez személyes utility, nem vállalati platform.

Ne tervezz:

* felhasználói fiókokat;
* felhőszinkronizálást;
* többfelhasználós jogosultságkezelést;
* szerveroldali adatbázist;
* plugin marketplace-et;
* mikroservice-architektúrát;
* szükségtelen absztrakciós rétegeket.

A kód legyen olyan egyszerű, amilyen lehet, de ne egyszerűbb annál, amit a biztonságos processzkezelés és konfigurációmentés megkövetel.

---

# 29. Első végrehajtandó feladat

A prompt megkapása után először kizárólag a **0. szakaszt** végezd el:

* repository audit;
* design ZIP audit;
* `mdedit` audit;
* CI audit;
* architektúraterv;
* MVP backlog;
* kockázatok;
* javasolt fájlstruktúra.

Ne kezdj még teljes alkalmazásimplementációba.

A 0. szakasz végén adj konkrét jelentést, és várj a következő fejlesztési szakasz elindítására.
