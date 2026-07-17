// Managed tools (10. szakasz): az app maga tölti le és verziózza az eszközöket
// a data/tools/<eszköz>/<verzió>/ alá; az aktív verziót a `current` marker jelöli
// (atomi átváltás, a korábbi verzió rollbackhez megmarad). Ez a modul az
// elrendezést/markert és a Tauri command-okat adja; a letöltési források a
// `sources`, a telepítési folyamat az `install` almodulban él. A managed
// eszközök nem részei a backupnak (újra letölthető állapot).

mod install;
mod sources;

use std::fs;
use std::path::{Path, PathBuf};

use tauri::AppHandle;

use crate::data_fs::atomic_write;
use crate::storage;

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
    tauri::async_runtime::spawn_blocking(move || sources::latest_version(&kind))
        .await
        .map_err(|e| format!("Feladat-hiba: {e}"))?
}

/// A legfrissebb verzió telepítése és aktiválása; visszaadja a verziót.
#[tauri::command]
pub async fn managed_install(app: AppHandle, kind: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || install::install_blocking(&app, &kind))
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
    fn version_safety() {
        assert!(is_safe_version("2026.07.10"));
        assert!(is_safe_version("2.4.2"));
        assert!(!is_safe_version("../evil"));
        assert!(!is_safe_version("a/b"));
        assert!(!is_safe_version(""));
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
}
