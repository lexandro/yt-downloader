// Eszközfelderítés a feloldási sorrend szerint: (1) explicit beállított út,
// (2) managed telepítés (tools/<eszköz>/<aktív verzió>/), (3) az app `tools/`
// könyvtára laposan, (4) PATH, (5) Python-modul (yt-dlp/pip esetén).
// Verzió lekérése az eszköz saját `--version` kimenetéből. Nincs shell — mindig
// executable + argumentumlista.

use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

use tauri::AppHandle;

use crate::process::no_window;
use crate::storage;

/// Egy verzió-lekérés maximális ideje — a beragadt eszköz (pl. Python-stub) ne fagyasszon.
const CAPTURE_TIMEOUT: Duration = Duration::from_secs(8);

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
    /// "explicit" | "managed" | "tools" | "path" | "python-module" | ""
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

/// Egy futtatható felderítése a feloldási sorrend elején
/// (explicit → managed → tools/ laposan → PATH). Visszaadja az utat és a forrást.
fn find_executable(
    name: &str,
    explicit: &str,
    tools_dir: &Path,
) -> Option<(PathBuf, &'static str)> {
    if !explicit.is_empty() && Path::new(explicit).is_file() {
        return Some((PathBuf::from(explicit), "explicit"));
    }
    if let Some(candidate) = crate::managed::managed_executable(tools_dir, name) {
        return Some((candidate, "managed"));
    }
    for ext in ["", ".exe"] {
        let candidate = tools_dir.join(format!("{name}{ext}"));
        if candidate.is_file() {
            return Some((candidate, "tools"));
        }
    }
    which(name).map(|p| (p, "path"))
}

/// Egy program futtatása timeouttal; a kimenet (stdout/stderr) első hasznos sora.
/// A verzió-kimenetek kicsik, ezért a pipe nem telik meg a kilépés előtt; egy
/// beragadt eszközt a timeout leállít (nincs végtelen várakozás a fő logikában).
fn capture(program: &Path, args: &[&str]) -> Option<String> {
    let mut cmd = Command::new(program);
    cmd.args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    no_window(&mut cmd);
    let mut child = cmd.spawn().ok()?;

    let start = Instant::now();
    loop {
        match child.try_wait() {
            Ok(Some(_)) => break,
            Ok(None) => {
                if start.elapsed() > CAPTURE_TIMEOUT {
                    let _ = child.kill();
                    let _ = child.wait();
                    return None;
                }
                std::thread::sleep(Duration::from_millis(40));
            }
            Err(_) => return None,
        }
    }

    let mut out = String::new();
    if let Some(mut s) = child.stdout.take() {
        let _ = s.read_to_string(&mut out);
    }
    if out.trim().is_empty() {
        if let Some(mut s) = child.stderr.take() {
            let _ = s.read_to_string(&mut out);
        }
    }
    out.lines()
        .map(str::trim)
        .find(|l| !l.is_empty())
        .map(str::to_string)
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
            let v = extract_version(&raw);
            // Csak akkor tekintjük megtaláltnak, ha valódi verzió jött (nem pl. a
            // "No module named yt_dlp" hiba vagy a Python-stub üzenete).
            if looks_like_version(&v) {
                return ToolInfo {
                    kind: "yt-dlp".to_string(),
                    required: true,
                    found: true,
                    mode: "python-module".to_string(),
                    path: py.to_string_lossy().to_string(),
                    version: Some(v),
                    source: "python-module".to_string(),
                };
            }
        }
    }
    missing("yt-dlp", true)
}

/// Verzió-szerűen kezdődik-e (számjeggyel) — a false-positive „megtalálva" ellen.
pub(crate) fn looks_like_version(s: &str) -> bool {
    s.chars().next().is_some_and(|c| c.is_ascii_digit())
}

/// Egy futtatható `--version` próbája (a managed telepítés működési próbája is ezt hívja).
pub(crate) fn probe_version(path: &Path) -> Option<String> {
    capture(path, &["--version"]).map(|v| extract_version(&v))
}

/// Háttérszálon fut (spawn_blocking), hogy a verzió-lekérések ne fagyasszák a UI-t.
#[tauri::command]
pub async fn check_environment(
    app: AppHandle,
    toolchain: ToolchainConfig,
) -> Result<EnvironmentReport, String> {
    tauri::async_runtime::spawn_blocking(move || check_environment_blocking(&app, &toolchain))
        .await
        .map_err(|e| format!("A környezetellenőrzés feladat hibája: {e}"))?
}

fn check_environment_blocking(
    app: &AppHandle,
    toolchain: &ToolchainConfig,
) -> Result<EnvironmentReport, String> {
    let data_dir = storage::data_dir(app)?;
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
