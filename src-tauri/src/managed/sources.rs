// A managed eszközök letöltési forrásai (Windows x64): honnan jön a legfrissebb
// verzió, az artefakt és a checksum. HTTP: kis blocking kliens (ureq) schannel
// TLS-sel — mindig spawn_blocking alól hívva.

use std::sync::Arc;
use std::time::Duration;

use super::is_safe_version;

const HTTP_TIMEOUT: Duration = Duration::from_secs(600);
const USER_AGENT: &str = "yt-downloader-managed-tools";

fn agent() -> Result<ureq::Agent, String> {
    let tls = native_tls::TlsConnector::new().map_err(|e| format!("TLS-hiba: {e}"))?;
    Ok(ureq::AgentBuilder::new()
        .tls_connector(Arc::new(tls))
        .timeout(HTTP_TIMEOUT)
        .build())
}

pub(super) fn http_get(url: &str) -> Result<ureq::Response, String> {
    agent()?
        .get(url)
        .set("User-Agent", USER_AGENT)
        .call()
        .map_err(|e| format!("Letöltési hiba ({url}): {e}"))
}

pub(super) fn http_get_text(url: &str) -> Result<String, String> {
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
pub(super) fn latest_version(kind: &str) -> Result<String, String> {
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
pub(super) fn artifact(kind: &str, version: &str) -> Result<(String, String), String> {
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
pub(super) fn checksum_url(kind: &str, version: &str) -> Option<String> {
    match kind {
        "yt-dlp" => Some(format!(
            "https://github.com/yt-dlp/yt-dlp/releases/download/{version}/SHA2-256SUMS"
        )),
        "deno" => Some(format!(
            "https://github.com/denoland/deno/releases/download/v{version}/deno-x86_64-pc-windows-msvc.zip.sha256sum"
        )),
        "ffmpeg" => Some(
            "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip.sha256".to_string(),
        ),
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn strips_leading_v_from_tags() {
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
}
