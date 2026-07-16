# Kockázatok és nyitott kérdések — yt-downloader

> Élő dokumentum. A 0. szakasz kimenete. A nyitott kérdéseket a releváns szakasz
> előtt kell eldönteni; addig a javasolt alapértelmezés érvényes.

## Kockázatok

| # | Kockázat | Hatás | Mérséklés |
|---|---|---|---|
| R1 | Adatvesztés hibás config-írásnál | magas | Atomi írás + `.bak` + validálás mentés előtt; sikertelen migráció nem ír felül; tesztek. |
| R2 | Árva yt-dlp/FFmpeg folyamatok app-bezáráskor | közepes | Rust tartja nyilván a child-eket, bezáráskor terminate; cancel-állapot tesztelve. |
| R3 | Shell-injekció fájlnév/URL/albumnév útján | magas | SOHA shell string; executable + argumentumlista; allowlist; nincs `cmd /c` összefűzés. |
| R4 | Törékeny yt-dlp kimenet-parse | közepes | Gépi kimenet (`--print`, stabil progress template, saját prefix); parser pure TS, tesztelt. |
| R5 | Portable írásjog hiánya (Program Files) | közepes | Írhatóság-ellenőrzés; érthető figyelmeztetés; nincs csendes fallback-írás. |
| R6 | Bundle-méret elszállása | alacsony | Nincs Python/FFmpeg/Node bundle; csak a használt Lucide-ikonok; kevés függőség, mindegyik indokolva; build-size riport. |
| R7 | CSP-lazítás igénye (Google Fonts – Archivo) | alacsony | Betűt **lokálisan** csomagoljuk (self-hosted woff2), nem külső CDN — CSP marad szigorú. |
| R8 | Live reload félkész fájlt olvas | közepes | Debounce; validálás alkalmazás előtt; érvénytelennél utolsó jó állapot marad. |
| R9 | Nagy scope → fékész, dekoratív UI | közepes | Szakaszos MVP; nincs álbeállítás; minden szakasz „kész" definícióhoz kötve. |
| R10 | Windows CI-runner hiánya (Tauri build) | alacsony | MVP alatt frontend-quality CI elég; a Windows build job a 6. szakasz körül, lokális `build.bat` addig is. |

## Nyitott kérdések

| # | Kérdés | Javasolt alapértelmezés (döntésig ez él) | Mikor kell |
|---|---|---|---|
| Q1 | `smol-toml` bevezetése rendben? (egyetlen új frontend-függőség a config-parse-hoz) | Igen — kicsi, ESM, típusos, TS-tesztelhetőség. | 2. szakasz |
| Q2 | Archivo betű: lokálisan csomagolt woff2 (CSP-barát) vs. rendszer-fallback | Lokális woff2 (400/600/800) a `static/`-ban; fallback `system-ui`. | 1. szakasz |
| Q3 | Lucide-ikonok: egyenként importált SVG-k (méret) vs. ikon-font | Egyenkénti inline SVG csak a használt nevekre (`components/Icon.svelte`). | 1. szakasz |
| Q4 | Playlist metadata-lekérés: `yt-dlp --flat-playlist -J` shape | `--flat-playlist --dump-single-json`, stabil videoId-ra képezve. | 5. szakasz |
| Q5 | Windows build job a GitLab CI-ba MVP alatt vagy után? | Után (R10) — MVP alatt lokális build elég. | 6. szakasz |
| Q6 | Sötét mód: rendszer-követés vs. kézi kapcsoló | Mindkettő (`theme = light\|dark\|system`), alap `system`. | 6. szakasz |
| Q7 | Alkalmazásfrissítés mechanizmusa (Tauri updater vs. portable helper) | MVP után döntjük az `mdedit` audit alapján; MVP-ben nincs self-update. | 11. szakasz |

## Feltételezések, amelyeket jelezni kell, ha tévesek
- A felhasználó gépén yt-dlp/FFmpeg/Python **rendszer-szinten vagy PATH-on** elérhető (MVP nem tölti le őket).
- Egyszerre **egy** aktív médiatétel tölt (MVP); a több párhuzamos a 8. szakasz.
- A célgép Windows 10/11 x64; nincs cross-platform igény.
