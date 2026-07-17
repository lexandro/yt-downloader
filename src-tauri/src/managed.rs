// Managed tools (10. szakasz): az app maga tölti le és verziózza az eszközöket
// a data/tools/<eszköz>/<verzió>/ alá. Folyamat: letöltés → checksum-ellenőrzés
// → ideiglenes könyvtár → működési próba (--version) → az aktív verzió atomi
// átváltása (`current` marker) → a korábbi verzió megmarad rollbackhez.
// A felderítés (tools.rs) a markert követi; a managed eszközök nem részei a
// backupnak (újra letölthető állapot). Csak Windows x64 forrásokat kezelünk.

use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;

use sha2::{Digest, Sha256};
use tauri::{AppHandle, Emitter};

use crate::data_fs::atomic_write;
use crate::storage;
use crate::tools::{looks_like_version, probe_version};

const HTTP_TIMEOUT: Duration = Duration::from_secs(600);
const USER_AGENT: &str = "yt-downloader-managed-tools";

/// A kezelhető eszközök. A ffprobe az ffmpeg-csomag része (egy verziókönyvtár).
pub const MANAGED_KINDS: [&str; 3] = ["yt-dlp", "ffmpeg", "deno"];

/// Egy eszköz verziókönyvtárában elvárt futtathatók (az első a próba célpontja is).
fn expected_exes(kind: &str) -> &'static [&'static str] {
    match kind {
        "ffmpeg" => &["ffmpeg.exe", "ffprobe.exe"],
        "yt-dlp" => &["yt-dlp.exe"],
        "deno" => &["deno.exe"],
        _ => &[],
    }
}

/// Melyik managed könyvtárban él egy felderítendő futtatható (ffprobe → ffmpeg).
fn dir_for_executable(name: &str) -> Option<&'static str> {
    match name {
        "yt-dlp" => Some("yt-dlp"),
        "ffmpeg" | "ffprobe" => Some("ffmpeg"),
        "deno" => Some("deno"),
        _ => None,
    }
}

/// A verzió biztonságos könyvtárnév-e (path traversal és furcsa tagek ellen).
fn is_safe_version(v: &str) -> bool {
    !v.is_empty()
        && v.len() <= 64
        && v.chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-' || c == '_')
}

fn tools_root(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(storage::data_dir(app)?.join("tools"))
}

// — `current` marker (aktív verzió) —

fn read_current(tool_dir: &Path) -> Option<String> {
    let text = fs::read_to_string(tool_dir.join("current")).ok()?;
    let v = text.trim().to_string();
    if is_safe_version(&v) {
        Some(v)
    } else {
        None
    }
}

fn write_current(tool_dir: &Path, version: &str) -> Result<(), String> {
    atomic_write(&tool_dir.join("current"), version)
}

/// A felderítés belépője: az aktív managed verzió futtathatója, ha létezik.
pub fn managed_executable(tools_dir: &Path, name: &str) -> Option<PathBuf> {
    let dir = tools_dir.join(dir_for_executable(name)?);
    let version = read_current(&dir)?;
    let candidate = dir.join(version).join(format!("{name}.exe"));
    if candidate.is_file() {
        Some(candidate)
    } else {
        None
    }
}

/// A telepített (verziókönyvtárral rendelkező) verziók, újabb elöl (string-rendezés).
fn list_versions(tool_dir: &Path) -> Vec<String> {
    let mut versions: Vec<String> = fs::read_dir(tool_dir)
        .map(|rd| {
            rd.flatten()
                .filter(|e| e.path().is_dir())
                .filter_map(|e| e.file_name().to_str().map(str::to_string))
                .filter(|n| is_safe_version(n) && !n.starts_with(".tmp"))
                .collect()
        })
        .unwrap_or_default();
    versions.sort();
    versions.reverse();
    versions
}

// — HTTP (blocking; mindig spawn_blocking alól hívva) —

fn agent() -> Result<ureq::Agent, String> {
    let tls = native_tls::TlsConnector::new().map_err(|e| format!("TLS-hiba: {e}"))?;
    Ok(ureq::AgentBuilder::new()
        .tls_connector(Arc::new(tls))
        .timeout(HTTP_TIMEOUT)
        .build())
}

fn http_get(url: &str) -> Result<ureq::Response, String> {
    agent()?
        .get(url)
        .set("User-Agent", USER_AGENT)
        .call()
        .map_err(|e| format!("Letöltési hiba ({url}): {e}"))
}

fn http_get_text(url: &str) -> Result<String, String> {
    http_get(url)?
        .into_string()
        .map_err(|e| format!("Válasz olvasása sikertelen: {e}"))
}

/// A legutóbbi GitHub-release tag-je (pl. "2026.07.10" vagy "v2.4.2").
fn github_latest_tag(repo: &str) -> Result<String, String> {
    let body = http_get_text(&format!(
        "https://api.github.com/repos/{repo}/releases/latest"
    ))?;
    let json: serde_json::Value =
        serde_json::from_str(&body).map_err(|e| format!("Érvénytelen API-válasz: {e}"))?;
    json.get("tag_name")
        .and_then(|t| t.as_str())
        .map(str::to_string)
        .ok_or_else(|| "A release-válaszban nincs tag_name".to_string())
}

/// Tag → verzió (a vezető `v` nélkül).
fn version_from_tag(tag: &str) -> String {
    tag.trim_start_matches('v').to_string()
}

/// A legfrissebb elérhető verzió lekérése (hálózat).
fn latest_version(kind: &str) -> Result<String, String> {
    let version = match kind {
        "yt-dlp" => version_from_tag(&github_latest_tag("yt-dlp/yt-dlp")?),
        "deno" => version_from_tag(&github_latest_tag("denoland/deno")?),
        "ffmpeg" => http_get_text("https://www.gyan.dev/ffmpeg/builds/release-version")?
            .trim()
            .to_string(),
        _ => return Err(format!("Nem kezelt eszköz: {kind}")),
    };
    if is_safe_version(&version) {
        Ok(version)
    } else {
        Err(format!("Érvénytelen verzió-string a forrástól: {version}"))
    }
}

/// Az artefakt URL-je és fájlneve egy adott verzióhoz (Windows x64).
fn artifact(kind: &str, version: &str) -> Result<(String, String), String> {
    match kind {
        "yt-dlp" => Ok((
            format!("https://github.com/yt-dlp/yt-dlp/releases/download/{version}/yt-dlp.exe"),
            "yt-dlp.exe".to_string(),
        )),
        "deno" => Ok((
            format!(
                "https://github.com/denoland/deno/releases/download/v{version}/deno-x86_64-pc-windows-msvc.zip"
            ),
            "deno-x86_64-pc-windows-msvc.zip".to_string(),
        )),
        "ffmpeg" => Ok((
            "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip".to_string(),
            "ffmpeg-release-essentials.zip".to_string(),
        )),
        _ => Err(format!("Nem kezelt eszköz: {kind}")),
    }
}

/// A checksum-forrás URL-je (ha az adott projekt publikál ilyet).
fn checksum_url(kind: &str, version: &str) -> Option<String> {
    match kind {
        "yt-dlp" => Some(format!(
            "https://github.com/yt-dlp/yt-dlp/releases/download/{version}/SHA2-256SUMS"
        )),
        "deno" => Some(format!(
            "https://github.com/denoland/deno/releases/download/v{version}/deno-x86_64-pc-windows-msvc.zip.sha256sum"
        )),
        "ffmpeg" => {
            Some("https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip.sha256".to_string())
        }
        _ => None,
    }
}

/// A várt SHA-256 kiemelése egy checksum-szövegből: a fájlnevet tartalmazó sor
/// 64-hexes tokenje; ha nincs ilyen sor, az első 64-hexes token (egy-fájlos forma).
pub fn expected_hash(text: &str, filename: &str) -> Option<String> {
    let is_hash = |t: &str| t.len() == 64 && t.chars().all(|c| c.is_ascii_hexdigit());
    for line in text.lines() {
        if line.contains(filename) {
            if let Some(h) = line.split_whitespace().find(|t| is_hash(t)) {
                return Some(h.to_ascii_lowercase());
            }
        }
    }
    text.split_whitespace()
        .find(|t| is_hash(t))
        .map(str::to_ascii_lowercase)
}

/// Egy fájl SHA-256 hash-e hex-formában (streamelve — nagy fájlokhoz).
pub fn sha256_file(path: &Path) -> Result<String, String> {
    let mut file = File::open(path).map_err(|e| format!("Fájl megnyitása sikertelen: {e}"))?;
    let mut hasher = Sha256::new();
    let mut buf = [0u8; 64 * 1024];
    loop {
        let n = file
            .read(&mut buf)
            .map_err(|e| format!("Olvasási hiba: {e}"))?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }
    Ok(format!("{:x}", hasher.finalize()))
}

/// A keresett futtathatók kicsomagolása egy ZIP-ből a célkönyvtár GYÖKERÉBE
/// (a beágyazott bin/ útvonalak fájlnév szerint illeszkednek). Zip-slip ellen
/// csak a fájlnevet használjuk, az entry útvonalát soha.
pub fn extract_exes(zip_path: &Path, dest: &Path, wanted: &[&str]) -> Result<usize, String> {
    let file = File::open(zip_path).map_err(|e| format!("ZIP megnyitása sikertelen: {e}"))?;
    let mut archive = zip::ZipArchive::new(file).map_err(|e| format!("Érvénytelen ZIP: {e}"))?;
    let mut extracted = 0usize;
    for i in 0..archive.len() {
        let mut entry = archive
            .by_index(i)
            .map_err(|e| format!("ZIP-bejegyzés hibás: {e}"))?;
        let base = Path::new(entry.name())
            .file_name()
            .and_then(|n| n.to_str())
            .map(str::to_string);
        let Some(base) = base else { continue };
        if !wanted.iter().any(|w| w.eq_ignore_ascii_case(&base)) {
            continue;
        }
        let mut out = File::create(dest.join(&base))
            .map_err(|e| format!("Fájl létrehozása sikertelen: {e}"))?;
        std::io::copy(&mut entry, &mut out).map_err(|e| format!("Kicsomagolási hiba: {e}"))?;
        extracted += 1;
    }
    Ok(extracted)
}

// — Progress-esemény a UI-nak —

#[derive(serde::Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct ManagedProgress<'a> {
    tool: &'a str,
    /// "resolve" | "download" | "verify" | "probe" | "activate" | "done"
    phase: &'a str,
    /// Letöltési százalék (csak a download fázisban).
    pct: Option<u8>,
}

fn emit(app: &AppHandle, tool: &str, phase: &str, pct: Option<u8>) {
    let _ = app.emit("managed-progress", ManagedProgress { tool, phase, pct });
}

/// Letöltés fájlba, százalékos progress-eseményekkel (Content-Length alapján).
fn download_to(app: &AppHandle, tool: &str, url: &str, dest: &Path) -> Result<(), String> {
    let resp = http_get(url)?;
    let total: Option<u64> = resp
        .header("Content-Length")
        .and_then(|v| v.parse().ok())
        .filter(|n| *n > 0);
    let mut reader = resp.into_reader();
    let mut file = File::create(dest).map_err(|e| format!("Fájl létrehozása sikertelen: {e}"))?;
    let mut buf = [0u8; 64 * 1024];
    let mut written: u64 = 0;
    let mut last_pct: u8 = 0;
    loop {
        let n = reader
            .read(&mut buf)
            .map_err(|e| format!("Letöltési hiba: {e}"))?;
        if n == 0 {
            break;
        }
        file.write_all(&buf[..n])
            .map_err(|e| format!("Írási hiba: {e}"))?;
        written += n as u64;
        if let Some(t) = total {
            let pct = ((written * 100) / t).min(100) as u8;
            if pct != last_pct {
                last_pct = pct;
                emit(app, tool, "download", Some(pct));
            }
        }
    }
    Ok(())
}

// — Telepítési folyamat (a spec 24. § lépései szerint) —

fn install_blocking(app: &AppHandle, kind: &str) -> Result<String, String> {
    let exes = expected_exes(kind);
    if exes.is_empty() {
        return Err(format!("Nem kezelt eszköz: {kind}"));
    }
    emit(app, kind, "resolve", None);
    let version = latest_version(kind)?;
    let tool_dir = tools_root(app)?.join(kind);
    let ver_dir = tool_dir.join(&version);

    // Ha ez a verzió már telepítve van, csak aktiváljuk (nincs újraletöltés).
    if exes.iter().all(|e| ver_dir.join(e).is_file()) {
        emit(app, kind, "activate", None);
        write_current(&tool_dir, &version)?;
        emit(app, kind, "done", None);
        return Ok(version);
    }

    // 1–3) letöltés ideiglenes könyvtárba
    let tmp = tool_dir.join(format!(".tmp-{version}"));
    let _ = fs::remove_dir_all(&tmp);
    fs::create_dir_all(&tmp).map_err(|e| format!("Könyvtár létrehozása sikertelen: {e}"))?;
    let result = install_steps(app, kind, &version, &tmp, exes, &tool_dir, &ver_dir);
    if result.is_err() {
        let _ = fs::remove_dir_all(&tmp); // félkész állapot nem marad
    }
    result
}

fn install_steps(
    app: &AppHandle,
    kind: &str,
    version: &str,
    tmp: &Path,
    exes: &[&str],
    tool_dir: &Path,
    ver_dir: &Path,
) -> Result<String, String> {
    let (url, filename) = artifact(kind, version)?;
    let art_path = tmp.join(&filename);
    emit(app, kind, "download", Some(0));
    download_to(app, kind, &url, &art_path)?;

    // 2) checksum: eltérés = kemény hiba; hiányzó forrás (pl. 404) = próba-alapú
    // folytatás (a sidecar úgyis ugyanarról a hostról jön — sérülés ellen véd).
    emit(app, kind, "verify", None);
    if let Some(sum_url) = checksum_url(kind, version) {
        match http_get_text(&sum_url) {
            Ok(text) => {
                let expected = expected_hash(&text, &filename)
                    .ok_or_else(|| "A checksum-fájlban nincs használható hash".to_string())?;
                let actual = sha256_file(&art_path)?;
                if actual != expected {
                    return Err(format!(
                        "Checksum-eltérés ({filename}): várt {expected}, kapott {actual}"
                    ));
                }
            }
            Err(_) => { /* nincs elérhető checksum — a működési próba dönt */ }
        }
    }

    // kicsomagolás vagy elhelyezés
    if filename.ends_with(".zip") {
        let found = extract_exes(&art_path, tmp, exes)?;
        if found < exes.len() {
            return Err(format!(
                "A csomagból hiányzik futtatható ({found}/{} találat)",
                exes.len()
            ));
        }
        let _ = fs::remove_file(&art_path);
    }

    // 4) működési próba: minden futtatható adjon verzió-szerű kimenetet
    emit(app, kind, "probe", None);
    for exe in exes {
        let path = tmp.join(exe);
        let v = probe_version(&path).ok_or_else(|| format!("A(z) {exe} próbája sikertelen"))?;
        if !looks_like_version(&v) {
            return Err(format!("A(z) {exe} nem adott érvényes verziót: {v}"));
        }
    }

    // 5) atomi átváltás: tmp → verziókönyvtár, majd current marker
    emit(app, kind, "activate", None);
    if ver_dir.exists() {
        fs::remove_dir_all(ver_dir)
            .map_err(|e| format!("Régi könyvtár törlése sikertelen: {e}"))?;
    }
    fs::rename(tmp, ver_dir).map_err(|e| format!("Véglegesítés sikertelen: {e}"))?;
    write_current(tool_dir, version)?;
    emit(app, kind, "done", None);
    Ok(version.to_string())
}

// — Tauri command-ok —

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ManagedStatus {
    pub kind: String,
    pub versions: Vec<String>,
    pub current: Option<String>,
}

/// A telepített managed verziók és az aktív verzió eszközönként (offline).
#[tauri::command]
pub fn managed_status(app: AppHandle) -> Result<Vec<ManagedStatus>, String> {
    let root = tools_root(&app)?;
    Ok(MANAGED_KINDS
        .iter()
        .map(|kind| {
            let dir = root.join(kind);
            ManagedStatus {
                kind: kind.to_string(),
                versions: list_versions(&dir),
                current: read_current(&dir),
            }
        })
        .collect())
}

/// A legfrissebb elérhető verzió (hálózati hívás — háttérszálon).
#[tauri::command]
pub async fn managed_latest(kind: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || latest_version(&kind))
        .await
        .map_err(|e| format!("Feladat-hiba: {e}"))?
}

/// A legfrissebb verzió telepítése és aktiválása; visszaadja a verziót.
#[tauri::command]
pub async fn managed_install(app: AppHandle, kind: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || install_blocking(&app, &kind))
        .await
        .map_err(|e| format!("Feladat-hiba: {e}"))?
}

/// Egy már telepített verzió aktiválása (rollback = korábbi verzió aktiválása).
#[tauri::command]
pub fn managed_activate(app: AppHandle, kind: String, version: String) -> Result<(), String> {
    if !is_safe_version(&version) {
        return Err("Érvénytelen verzió".to_string());
    }
    let tool_dir = tools_root(&app)?.join(&kind);
    let ver_dir = tool_dir.join(&version);
    let ok = expected_exes(&kind)
        .iter()
        .all(|e| ver_dir.join(e).is_file());
    if !ok {
        return Err(format!("A(z) {version} verzió nincs (teljesen) telepítve"));
    }
    write_current(&tool_dir, &version)
}

/// Egy telepített verzió eltávolítása (az aktív nem távolítható el).
#[tauri::command]
pub fn managed_remove(app: AppHandle, kind: String, version: String) -> Result<(), String> {
    if !is_safe_version(&version) {
        return Err("Érvénytelen verzió".to_string());
    }
    let tool_dir = tools_root(&app)?.join(&kind);
    if read_current(&tool_dir).as_deref() == Some(version.as_str()) {
        return Err("Az aktív verzió nem távolítható el — előbb válts át másikra".to_string());
    }
    let ver_dir = tool_dir.join(&version);
    if ver_dir.is_dir() {
        fs::remove_dir_all(&ver_dir).map_err(|e| format!("Törlés sikertelen: {e}"))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(tag: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("ytdl-managed-{}-{}", std::process::id(), tag));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn version_safety_and_tag_stripping() {
        assert!(is_safe_version("2026.07.10"));
        assert!(is_safe_version("2.4.2"));
        assert!(!is_safe_version("../evil"));
        assert!(!is_safe_version("a/b"));
        assert!(!is_safe_version(""));
        assert_eq!(version_from_tag("v2.4.2"), "2.4.2");
        assert_eq!(version_from_tag("2026.07.10"), "2026.07.10");
    }

    #[test]
    fn expected_hash_parses_multi_and_single_file_forms() {
        let h = "a".repeat(64);
        let multi = format!("{}  other.exe\n{h}  yt-dlp.exe\n", "b".repeat(64));
        assert_eq!(expected_hash(&multi, "yt-dlp.exe"), Some(h.clone()));
        // egy-fájlos forma (csak a hash, fájlnév nélkül)
        assert_eq!(expected_hash(&format!("{h}\n"), "x.zip"), Some(h.clone()));
        // hexre nem hasonlító szöveg → nincs találat
        assert_eq!(expected_hash("no hash here", "x.zip"), None);
    }

    #[test]
    fn sha256_file_matches_known_vector() {
        let dir = temp_dir("sha");
        let p = dir.join("abc.txt");
        fs::write(&p, "abc").unwrap();
        assert_eq!(
            sha256_file(&p).unwrap(),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
    }

    #[test]
    fn current_marker_roundtrip_and_managed_lookup() {
        let root = temp_dir("lookup");
        let ver_dir = root.join("ffmpeg").join("7.1");
        fs::create_dir_all(&ver_dir).unwrap();
        fs::write(ver_dir.join("ffmpeg.exe"), "x").unwrap();
        fs::write(ver_dir.join("ffprobe.exe"), "x").unwrap();
        write_current(&root.join("ffmpeg"), "7.1").unwrap();

        // ffmpeg ÉS ffprobe is az ffmpeg-könyvtár aktív verziójából jön
        assert!(managed_executable(&root, "ffmpeg").is_some());
        let probe = managed_executable(&root, "ffprobe").unwrap();
        assert!(probe.ends_with(Path::new("ffmpeg").join("7.1").join("ffprobe.exe")));
        // ismeretlen eszköz / hiányzó current → None
        assert!(managed_executable(&root, "python").is_none());
        assert!(managed_executable(&root, "yt-dlp").is_none());
    }

    #[test]
    fn list_versions_skips_tmp_and_sorts_newest_first() {
        let dir = temp_dir("versions").join("yt-dlp");
        for v in ["2026.05.01", "2026.07.10", ".tmp-2026.08.01"] {
            fs::create_dir_all(dir.join(v)).unwrap();
        }
        assert_eq!(list_versions(&dir), vec!["2026.07.10", "2026.05.01"]);
    }

    #[test]
    fn extract_exes_matches_basename_ignoring_nested_paths() {
        let dir = temp_dir("zip");
        let zip_path = dir.join("pkg.zip");
        let file = File::create(&zip_path).unwrap();
        let mut zw = zip::ZipWriter::new(file);
        let opts = zip::write::SimpleFileOptions::default();
        zw.start_file("ffmpeg-7.1/bin/ffmpeg.exe", opts).unwrap();
        zw.write_all(b"bin1").unwrap();
        zw.start_file("ffmpeg-7.1/bin/ffprobe.exe", opts).unwrap();
        zw.write_all(b"bin2").unwrap();
        zw.start_file("ffmpeg-7.1/README.txt", opts).unwrap();
        zw.write_all(b"doc").unwrap();
        zw.finish().unwrap();

        let out = temp_dir("zip-out");
        let n = extract_exes(&zip_path, &out, &["ffmpeg.exe", "ffprobe.exe"]).unwrap();
        assert_eq!(n, 2);
        assert_eq!(fs::read(out.join("ffmpeg.exe")).unwrap(), b"bin1");
        assert_eq!(fs::read(out.join("ffprobe.exe")).unwrap(), b"bin2");
        assert!(!out.join("README.txt").exists());
    }
}
