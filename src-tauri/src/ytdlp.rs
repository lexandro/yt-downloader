// yt-dlp futtatás: streamelő letöltés (a folyamatrétegen át) és metadata-lekérés.
// Az executable-t a tools::ytdlp_command oldja fel (allowlist); a frontend csak
// argumentumlistát ad, sose executable-t vagy shell stringet.

use std::process::Command;

use tauri::AppHandle;

use crate::process;
use crate::storage;
use crate::tools::{self, ToolchainConfig};

/// Egy letöltendő tétel indítása: base-args (pl. -m yt_dlp) + a felépített argumentumok.
/// Streamel (process-output/-exit event) és visszaadja a folyamat azonosítóját.
#[tauri::command]
pub fn run_ytdlp(
    app: AppHandle,
    toolchain: ToolchainConfig,
    args: Vec<String>,
) -> Result<u64, String> {
    let (program, mut full) = tools::ytdlp_command(&app, &toolchain)?;
    full.extend(args);
    process::spawn(&app, &program, &full)
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MetaItem {
    pub url: String,
    pub id: String,
    pub title: String,
    pub duration_seconds: Option<f64>,
    pub uploader: Option<String>,
    /// Ha az adott URL lekérése hibázott.
    pub error: Option<String>,
}

fn str_field(v: &serde_json::Value, key: &str) -> Option<String> {
    v.get(key).and_then(|x| x.as_str()).map(str::to_string)
}

/// Könnyített metadata-lekérés több URL-re (nincs médialetöltés). Egy yt-dlp
/// processz kezeli az összes URL-t; soronként egy JSON objektum a stdouton.
/// Háttérszálon fut (spawn_blocking), hogy a hálózati metadata-lekérés ne fagyassza a UI-t.
#[tauri::command]
pub async fn fetch_metadata(
    app: AppHandle,
    toolchain: ToolchainConfig,
    urls: Vec<String>,
) -> Result<Vec<MetaItem>, String> {
    if urls.is_empty() {
        return Ok(Vec::new());
    }
    tauri::async_runtime::spawn_blocking(move || fetch_metadata_blocking(&app, &toolchain, &urls))
        .await
        .map_err(|e| format!("A metadata-lekérés feladat hibája: {e}"))?
}

fn fetch_metadata_blocking(
    app: &AppHandle,
    toolchain: &ToolchainConfig,
    urls: &[String],
) -> Result<Vec<MetaItem>, String> {
    let (program, base) = tools::ytdlp_command(app, toolchain)?;
    let mut args = base;
    for a in [
        "--dump-json",
        "--no-download",
        "--no-playlist",
        "--ignore-errors",
    ] {
        args.push(a.to_string());
    }
    args.extend(urls.iter().cloned());

    let mut cmd = Command::new(&program);
    cmd.args(&args);
    cmd.env("PYTHONUTF8", "1");
    cmd.env("PYTHONIOENCODING", "utf-8");
    process::no_window(&mut cmd);
    let output = cmd
        .output()
        .map_err(|e| format!("A metadata-lekérés indítása sikertelen: {e}"))?;

    let stdout = String::from_utf8_lossy(&output.stdout);
    let mut items = Vec::new();
    for line in stdout.lines() {
        let line = line.trim();
        if line.is_empty() {
            continue;
        }
        if let Ok(v) = serde_json::from_str::<serde_json::Value>(line) {
            // original_url = a felhasználó által megadott URL (ehhez tudunk párosítani);
            // ha nincs, a webpage_url a kanonikus.
            let url = str_field(&v, "original_url")
                .or_else(|| str_field(&v, "webpage_url"))
                .unwrap_or_default();
            items.push(MetaItem {
                url,
                id: str_field(&v, "id").unwrap_or_default(),
                title: str_field(&v, "title").unwrap_or_else(|| "(ismeretlen cím)".to_string()),
                duration_seconds: v.get("duration").and_then(serde_json::Value::as_f64),
                uploader: str_field(&v, "uploader"),
                error: None,
            });
        }
    }

    // Ha egyetlen elemet sem kaptunk, a stderr hordozza a valódi hibát (nem streamelt).
    if items.is_empty() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        let msg = stderr.trim();
        if !msg.is_empty() {
            return Err(msg.lines().take(5).collect::<Vec<_>>().join(" | "));
        }
    }
    Ok(items)
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaylistEntry {
    pub id: String,
    pub url: String,
    pub title: String,
    pub duration_seconds: Option<f64>,
    pub available: bool,
}

fn entry_available(title: &Option<String>) -> bool {
    match title.as_deref() {
        None => false,
        Some(t) => !matches!(
            t,
            "[Private video]" | "[Deleted video]" | "[Unavailable video]"
        ),
    }
}

/// Könnyített playlist-lekérés (--flat-playlist): nincs médialetöltés, csak a
/// bejegyzések azonosítója/címe. Háttérszálon fut (nem fagyaszt).
#[tauri::command]
pub async fn fetch_playlist(
    app: AppHandle,
    toolchain: ToolchainConfig,
    url: String,
) -> Result<Vec<PlaylistEntry>, String> {
    tauri::async_runtime::spawn_blocking(move || fetch_playlist_blocking(&app, &toolchain, &url))
        .await
        .map_err(|e| format!("A playlist-lekérés feladat hibája: {e}"))?
}

fn fetch_playlist_blocking(
    app: &AppHandle,
    toolchain: &ToolchainConfig,
    url: &str,
) -> Result<Vec<PlaylistEntry>, String> {
    let (program, base) = tools::ytdlp_command(app, toolchain)?;
    let mut args = base;
    for a in ["--flat-playlist", "--dump-single-json"] {
        args.push(a.to_string());
    }
    args.push(url.to_string());

    let mut cmd = Command::new(&program);
    cmd.args(&args);
    cmd.env("PYTHONUTF8", "1");
    cmd.env("PYTHONIOENCODING", "utf-8");
    process::no_window(&mut cmd);
    let output = cmd
        .output()
        .map_err(|e| format!("A playlist-lekérés indítása sikertelen: {e}"))?;

    let stdout = String::from_utf8_lossy(&output.stdout);
    let root: serde_json::Value = serde_json::from_str(stdout.trim()).map_err(|_| {
        let stderr = String::from_utf8_lossy(&output.stderr);
        let msg = stderr.trim();
        if msg.is_empty() {
            "A playlist nem értelmezhető (üres válasz)".to_string()
        } else {
            msg.lines().take(5).collect::<Vec<_>>().join(" | ")
        }
    })?;

    let entries = root
        .get("entries")
        .and_then(serde_json::Value::as_array)
        .ok_or_else(|| "A válasz nem tartalmaz playlist-bejegyzéseket".to_string())?;

    let mut items = Vec::new();
    for e in entries {
        let id = str_field(e, "id").unwrap_or_default();
        if id.is_empty() {
            continue;
        }
        let title = str_field(e, "title");
        let available = entry_available(&title);
        let url = str_field(e, "url")
            .or_else(|| str_field(e, "webpage_url"))
            .unwrap_or_else(|| format!("https://www.youtube.com/watch?v={id}"));
        items.push(PlaylistEntry {
            id,
            url,
            title: title.unwrap_or_else(|| "(ismeretlen cím)".to_string()),
            duration_seconds: e.get("duration").and_then(serde_json::Value::as_f64),
            available,
        });
    }
    Ok(items)
}

/// Egy könyvtár archive-fájljának útja (létrehozza az archives könyvtárat).
#[tauri::command]
pub fn library_archive_path(app: AppHandle, id: String) -> Result<String, String> {
    crate::data_fs::validate_id(&id)?;
    let dir = storage::data_dir(&app)?.join("archives");
    std::fs::create_dir_all(&dir)
        .map_err(|e| format!("Az archives könyvtár létrehozása sikertelen: {e}"))?;
    Ok(dir.join(format!("{id}.txt")).to_string_lossy().to_string())
}
