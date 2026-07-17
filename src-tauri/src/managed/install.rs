// A managed telepítési folyamat (a prompt 24. §-a szerint): letöltés →
// checksum-ellenőrzés → ideiglenes könyvtár → működési próba (--version) →
// atomi átváltás (current marker). A korábbi verzió megmarad rollbackhez.
// Progress-események a UI-nak: managed-progress {tool, phase, pct}.

use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::Path;

use sha2::{Digest, Sha256};
use tauri::{AppHandle, Emitter};

use super::sources::{
    artifact, checksum_url, expected_hash, http_get, http_get_text, latest_version,
};
use super::{expected_exes, tools_root, write_current};
use crate::tools::{looks_like_version, probe_version};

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

pub(super) fn install_blocking(app: &AppHandle, kind: &str) -> Result<String, String> {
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

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    fn temp_dir(tag: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("ytdl-minst-{}-{}", std::process::id(), tag));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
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
