// Eszközfelderítés a feloldási sorrend szerint: (1) explicit beállított út,
// (2) az app `tools/` könyvtára, (3) PATH, (4) Python-modul (yt-dlp/pip esetén).
// Verzió lekérése az eszköz saját `--version` kimenetéből. Nincs shell — mindig
// executable + argumentumlista.

use std::path::{Path, PathBuf};
use std::process::Command;

use tauri::AppHandle;

use crate::storage;

#[derive(serde::Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ToolchainConfig {
    #[serde(default)]
    pub python_path: String,
    #[serde(default)]
    pub yt_dlp_path: String,
    #[serde(default)]
    pub ffmpeg_path: String,
    #[serde(default)]
    pub ffprobe_path: String,
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolInfo {
    pub kind: String,
    pub required: bool,
    pub found: bool,
    /// "direct" | "python-module" | "missing"
    pub mode: String,
    pub path: String,
    pub version: Option<String>,
    /// "explicit" | "tools" | "path" | "python-module" | ""
    pub source: String,
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EnvironmentReport {
    pub tools: Vec<ToolInfo>,
    pub data_dir_writable: bool,
}

/// Verzió-token kiemelése egy `--version` kimenetből (pl. "ffmpeg version 6.1.1 …" → "6.1.1").
fn extract_version(raw: &str) -> String {
    for tok in raw.split_whitespace() {
        let t = tok.trim_start_matches('v');
        if t.chars().next().is_some_and(|c| c.is_ascii_digit()) && t.contains('.') {
            return t.to_string();
        }
    }
    raw.trim().to_string()
}

/// Egyszerű PATH-keresés (mint a `where`): a név több lehetséges kiterjesztéssel.
fn which(name: &str) -> Option<PathBuf> {
    let path = std::env::var_os("PATH")?;
    let exts = ["", ".exe", ".cmd", ".bat"];
    for dir in std::env::split_paths(&path) {
        for ext in exts {
            let candidate = dir.join(format!("{name}{ext}"));
            if candidate.is_file() {
                return Some(candidate);
            }
        }
    }
    None
}

/// Egy futtatható felderítése a feloldási sorrend elején (explicit → tools/ → PATH).
/// Visszaadja az elérési utat és a forrás címkéjét.
fn find_executable(
    name: &str,
    explicit: &str,
    tools_dir: &Path,
) -> Option<(PathBuf, &'static str)> {
    if !explicit.is_empty() && Path::new(explicit).is_file() {
        return Some((PathBuf::from(explicit), "explicit"));
    }
    for ext in ["", ".exe"] {
        let candidate = tools_dir.join(format!("{name}{ext}"));
        if candidate.is_file() {
            return Some((candidate, "tools"));
        }
    }
    which(name).map(|p| (p, "path"))
}

/// Egy program futtatása és a kimenet (stdout+stderr) első hasznos sorának visszaadása.
fn capture(program: &Path, args: &[&str]) -> Option<String> {
    let output = Command::new(program).args(args).output().ok()?;
    if !output.status.success() && output.stdout.is_empty() && output.stderr.is_empty() {
        return None;
    }
    let text = if !output.stdout.is_empty() {
        String::from_utf8_lossy(&output.stdout).to_string()
    } else {
        String::from_utf8_lossy(&output.stderr).to_string()
    };
    text.lines().next().map(|l| l.trim().to_string())
}

fn direct_tool(
    kind: &str,
    name: &str,
    required: bool,
    explicit: &str,
    tools_dir: &Path,
) -> ToolInfo {
    match find_executable(name, explicit, tools_dir) {
        Some((path, source)) => {
            let version = capture(&path, &["--version"]).map(|v| extract_version(&v));
            ToolInfo {
                kind: kind.to_string(),
                required,
                found: true,
                mode: "direct".to_string(),
                path: path.to_string_lossy().to_string(),
                version,
                source: source.to_string(),
            }
        }
        None => missing(kind, required),
    }
}

fn missing(kind: &str, required: bool) -> ToolInfo {
    ToolInfo {
        kind: kind.to_string(),
        required,
        found: false,
        mode: "missing".to_string(),
        path: String::new(),
        version: None,
        source: String::new(),
    }
}

/// A yt-dlp futtatható parancsa: (program, alap-argumentumok). Közvetlen exe esetén
/// üres alap-argumentumok; Python-modul esetén `["-m", "yt_dlp"]`. A run_ytdlp és a
/// fetch_metadata is ezt használja (egyetlen feloldási pont — allowlist).
pub fn ytdlp_command(
    app: &AppHandle,
    toolchain: &ToolchainConfig,
) -> Result<(PathBuf, Vec<String>), String> {
    let tools_dir = storage::data_dir(app)?.join("tools");
    if let Some((path, _)) = find_executable("yt-dlp", &toolchain.yt_dlp_path, &tools_dir) {
        return Ok((path, Vec::new()));
    }
    if let Some((py, _)) = find_executable("python", &toolchain.python_path, &tools_dir) {
        return Ok((py, vec!["-m".to_string(), "yt_dlp".to_string()]));
    }
    Err("A yt-dlp nem található (sem közvetlenül, sem Python-modulként)".to_string())
}

/// yt-dlp: előbb közvetlen exe, ha nincs, Python-modulként (`python -m yt_dlp`).
fn resolve_ytdlp(explicit: &str, tools_dir: &Path, python: Option<&Path>) -> ToolInfo {
    if let Some((path, source)) = find_executable("yt-dlp", explicit, tools_dir) {
        let version = capture(&path, &["--version"]).map(|v| extract_version(&v));
        return ToolInfo {
            kind: "yt-dlp".to_string(),
            required: true,
            found: true,
            mode: "direct".to_string(),
            path: path.to_string_lossy().to_string(),
            version,
            source: source.to_string(),
        };
    }
    if let Some(py) = python {
        if let Some(raw) = capture(py, &["-m", "yt_dlp", "--version"]) {
            return ToolInfo {
                kind: "yt-dlp".to_string(),
                required: true,
                found: true,
                mode: "python-module".to_string(),
                path: py.to_string_lossy().to_string(),
                version: Some(extract_version(&raw)),
                source: "python-module".to_string(),
            };
        }
    }
    missing("yt-dlp", true)
}

#[tauri::command]
pub fn check_environment(
    app: AppHandle,
    toolchain: ToolchainConfig,
) -> Result<EnvironmentReport, String> {
    let data_dir = storage::data_dir(&app)?;
    let tools_dir = data_dir.join("tools");

    let python = direct_tool(
        "python",
        "python",
        false,
        &toolchain.python_path,
        &tools_dir,
    );
    let python_path = if python.found {
        Some(PathBuf::from(&python.path))
    } else {
        None
    };

    let ytdlp = resolve_ytdlp(&toolchain.yt_dlp_path, &tools_dir, python_path.as_deref());
    let ffmpeg = direct_tool("ffmpeg", "ffmpeg", true, &toolchain.ffmpeg_path, &tools_dir);
    let ffprobe = direct_tool(
        "ffprobe",
        "ffprobe",
        true,
        &toolchain.ffprobe_path,
        &tools_dir,
    );
    let node = direct_tool("node", "node", false, "", &tools_dir);
    let deno = direct_tool("deno", "deno", false, "", &tools_dir);
    let tools = vec![ytdlp, ffmpeg, ffprobe, python, node, deno];

    let data_dir_writable = std::fs::write(data_dir.join(".env-probe"), b"")
        .map(|_| {
            let _ = std::fs::remove_file(data_dir.join(".env-probe"));
            true
        })
        .unwrap_or(false);

    Ok(EnvironmentReport {
        tools,
        data_dir_writable,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_version_tokens() {
        assert_eq!(extract_version("ffmpeg version 6.1.1 Copyright"), "6.1.1");
        assert_eq!(extract_version("Python 3.12.1"), "3.12.1");
        assert_eq!(extract_version("2024.03.10"), "2024.03.10");
        assert_eq!(extract_version("v20.11.0"), "20.11.0");
    }

    #[test]
    fn falls_back_to_trimmed_line_without_version() {
        assert_eq!(extract_version("  no numbers here  "), "no numbers here");
    }
}
