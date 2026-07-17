// Beállítások exportálása/importálása ZIP-be. Tartalom: config.toml, sources/*,
// archives/*. Titok/cookie/média SOHA nem kerül bele (nem is tároljuk ott).
// Az import kétlépcsős: a frontend előbb ellenőrzi a manifest config.toml-ját,
// és csak érvényes csomag esetén hívja az import_backup-ot, amely előbb menti az
// aktuális állapotot, majd kicsomagol (zip-slip ellen szűrve).

use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::Path;
use std::time::{SystemTime, UNIX_EPOCH};

use tauri::AppHandle;
use zip::write::SimpleFileOptions;

use crate::storage;

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupManifest {
    pub has_config: bool,
    pub config_text: Option<String>,
    pub entries: Vec<String>,
}

const SUBDIRS: [&str; 2] = ["sources", "archives"];

/// Biztonságos entry-e (csak config.toml vagy sources/… / archives/…, traversal nélkül).
fn is_safe_entry(name: &str) -> bool {
    if name.contains("..") || name.starts_with('/') || name.contains('\\') {
        return false;
    }
    name == "config.toml" || SUBDIRS.iter().any(|p| name.starts_with(&format!("{p}/")))
}

fn millis() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0)
}

fn add_file(
    zw: &mut zip::ZipWriter<File>,
    path: &Path,
    name: &str,
    opts: SimpleFileOptions,
) -> Result<(), String> {
    if !path.exists() {
        return Ok(());
    }
    let bytes = fs::read(path).map_err(|e| format!("Fájl olvasása sikertelen: {e}"))?;
    zw.start_file(name, opts)
        .map_err(|e| format!("ZIP-bejegyzés sikertelen: {e}"))?;
    zw.write_all(&bytes)
        .map_err(|e| format!("ZIP-írás sikertelen: {e}"))?;
    Ok(())
}

fn add_subdir(
    zw: &mut zip::ZipWriter<File>,
    dir: &Path,
    prefix: &str,
    opts: SimpleFileOptions,
) -> Result<(), String> {
    if !dir.is_dir() {
        return Ok(());
    }
    let read = fs::read_dir(dir).map_err(|e| format!("Könyvtár olvasása sikertelen: {e}"))?;
    for entry in read.flatten() {
        let path = entry.path();
        if path.is_file() {
            if let Some(fname) = path.file_name().and_then(|n| n.to_str()) {
                add_file(zw, &path, &format!("{prefix}/{fname}"), opts)?;
            }
        }
    }
    Ok(())
}

pub fn export_to(data_dir: &Path, dest: &Path) -> Result<(), String> {
    let file = File::create(dest).map_err(|e| format!("Mentésfájl létrehozása sikertelen: {e}"))?;
    let mut zw = zip::ZipWriter::new(file);
    let opts = SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);
    add_file(&mut zw, &data_dir.join("config.toml"), "config.toml", opts)?;
    for sub in SUBDIRS {
        add_subdir(&mut zw, &data_dir.join(sub), sub, opts)?;
    }
    zw.finish()
        .map_err(|e| format!("A mentés lezárása sikertelen: {e}"))?;
    Ok(())
}

pub fn read_manifest(src: &Path) -> Result<BackupManifest, String> {
    let file = File::open(src).map_err(|e| format!("Mentés megnyitása sikertelen: {e}"))?;
    let mut archive =
        zip::ZipArchive::new(file).map_err(|e| format!("Érvénytelen ZIP-csomag: {e}"))?;
    let mut entries = Vec::new();
    let mut config_text = None;
    for i in 0..archive.len() {
        let mut f = archive
            .by_index(i)
            .map_err(|e| format!("ZIP-bejegyzés olvasása sikertelen: {e}"))?;
        let name = f.name().to_string();
        if name == "config.toml" {
            let mut s = String::new();
            f.read_to_string(&mut s)
                .map_err(|e| format!("config.toml olvasása sikertelen: {e}"))?;
            config_text = Some(s);
        }
        entries.push(name);
    }
    Ok(BackupManifest {
        has_config: config_text.is_some(),
        config_text,
        entries,
    })
}

fn copy_file(from: &Path, to: &Path) -> Result<(), String> {
    if from.exists() {
        if let Some(parent) = to.parent() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Könyvtár létrehozása sikertelen: {e}"))?;
        }
        fs::copy(from, to).map_err(|e| format!("Másolás sikertelen: {e}"))?;
    }
    Ok(())
}

fn copy_subdir(from: &Path, to: &Path) -> Result<(), String> {
    if !from.is_dir() {
        return Ok(());
    }
    for entry in fs::read_dir(from)
        .map_err(|e| format!("Könyvtár olvasása sikertelen: {e}"))?
        .flatten()
    {
        let path = entry.path();
        if path.is_file() {
            if let Some(name) = path.file_name() {
                copy_file(&path, &to.join(name))?;
            }
        }
    }
    Ok(())
}

/// Az aktuális állapot mentése import előtt (backups/pre-import-<millis>/).
fn backup_current(data_dir: &Path) -> Result<(), String> {
    let bdir = data_dir
        .join("backups")
        .join(format!("pre-import-{}", millis()));
    fs::create_dir_all(&bdir)
        .map_err(|e| format!("Mentés-könyvtár létrehozása sikertelen: {e}"))?;
    copy_file(&data_dir.join("config.toml"), &bdir.join("config.toml"))?;
    for sub in SUBDIRS {
        copy_subdir(&data_dir.join(sub), &bdir.join(sub))?;
    }
    Ok(())
}

pub fn import_from(data_dir: &Path, src: &Path) -> Result<(), String> {
    backup_current(data_dir)?;
    let file = File::open(src).map_err(|e| format!("Mentés megnyitása sikertelen: {e}"))?;
    let mut archive =
        zip::ZipArchive::new(file).map_err(|e| format!("Érvénytelen ZIP-csomag: {e}"))?;
    for i in 0..archive.len() {
        let mut f = archive
            .by_index(i)
            .map_err(|e| format!("ZIP-bejegyzés olvasása sikertelen: {e}"))?;
        let name = f.name().to_string();
        if !is_safe_entry(&name) {
            continue; // ismeretlen vagy nem biztonságos entry kihagyása
        }
        let target = data_dir.join(&name);
        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Könyvtár létrehozása sikertelen: {e}"))?;
        }
        let mut buf = Vec::new();
        f.read_to_end(&mut buf)
            .map_err(|e| format!("Kicsomagolás sikertelen: {e}"))?;
        fs::write(&target, buf).map_err(|e| format!("Fájl írása sikertelen: {e}"))?;
    }
    Ok(())
}

// — Support-csomag (9/4): a frontend által összeállított, MÁR kitakart szöveges
// fájlok ZIP-be írása. A tartalom-döntés (mi kerül bele, titkok kitakarása) a
// TS-oldalon él (core/diagnostics), ez a réteg csak becsomagol.

#[derive(serde::Deserialize)]
pub struct BundleFile {
    pub name: String,
    pub content: String,
}

/// Egyszerű, lapos fájlnév (nincs útvonal, nincs traversal).
fn is_safe_bundle_name(name: &str) -> bool {
    !name.is_empty()
        && name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.')
        && !name.contains("..")
}

pub fn write_text_bundle(dest: &Path, files: &[BundleFile]) -> Result<(), String> {
    let file = File::create(dest).map_err(|e| format!("Mentésfájl létrehozása sikertelen: {e}"))?;
    let mut zw = zip::ZipWriter::new(file);
    let opts = SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);
    for f in files {
        if !is_safe_bundle_name(&f.name) {
            return Err(format!("Érvénytelen fájlnév a csomagban: {}", f.name));
        }
        zw.start_file(&f.name, opts)
            .map_err(|e| format!("ZIP-bejegyzés sikertelen: {e}"))?;
        zw.write_all(f.content.as_bytes())
            .map_err(|e| format!("ZIP-írás sikertelen: {e}"))?;
    }
    zw.finish()
        .map_err(|e| format!("A csomag lezárása sikertelen: {e}"))?;
    Ok(())
}

// — Tauri command-ok —

#[tauri::command]
pub fn export_backup(app: AppHandle, dest: String) -> Result<(), String> {
    export_to(&storage::data_dir(&app)?, Path::new(&dest))
}

#[tauri::command]
pub fn export_support_bundle(dest: String, files: Vec<BundleFile>) -> Result<(), String> {
    write_text_bundle(Path::new(&dest), &files)
}

#[tauri::command]
pub fn read_backup_manifest(_app: AppHandle, src: String) -> Result<BackupManifest, String> {
    read_manifest(Path::new(&src))
}

#[tauri::command]
pub fn import_backup(app: AppHandle, src: String) -> Result<(), String> {
    import_from(&storage::data_dir(&app)?, Path::new(&src))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(tag: &str) -> std::path::PathBuf {
        let dir = std::env::temp_dir().join(format!("ytdl-bak-{}-{}", std::process::id(), tag));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn rejects_unsafe_entries() {
        assert!(is_safe_entry("config.toml"));
        assert!(is_safe_entry("sources/a.txt"));
        assert!(!is_safe_entry("../evil"));
        assert!(!is_safe_entry("/etc/passwd"));
        assert!(!is_safe_entry("sources\\a.txt"));
        assert!(!is_safe_entry("secrets.txt"));
    }

    #[test]
    fn support_bundle_writes_text_files_and_rejects_unsafe_names() {
        assert!(is_safe_bundle_name("diagnostics.txt"));
        assert!(is_safe_bundle_name("config-redacted.toml"));
        assert!(!is_safe_bundle_name("a/b.txt"));
        assert!(!is_safe_bundle_name("..\\evil"));
        assert!(!is_safe_bundle_name(""));

        let zip_path = temp_dir("bundle").join("support.zip");
        let files = vec![
            BundleFile {
                name: "diagnostics.txt".into(),
                content: "riport".into(),
            },
            BundleFile {
                name: "app.log".into(),
                content: "sor1\nsor2".into(),
            },
        ];
        write_text_bundle(&zip_path, &files).unwrap();
        let manifest = read_manifest(&zip_path).unwrap();
        assert!(manifest.entries.contains(&"diagnostics.txt".to_string()));
        assert!(manifest.entries.contains(&"app.log".to_string()));

        let bad = vec![BundleFile {
            name: "../evil".into(),
            content: "x".into(),
        }];
        assert!(write_text_bundle(&temp_dir("bundle2").join("s.zip"), &bad).is_err());
    }

    #[test]
    fn export_manifest_import_roundtrip() {
        let src = temp_dir("src");
        fs::write(src.join("config.toml"), "schemaVersion = 1").unwrap();
        fs::create_dir_all(src.join("sources")).unwrap();
        fs::write(src.join("sources").join("lib-a.txt"), "https://x").unwrap();

        let zip_path = temp_dir("zip").join("backup.zip");
        export_to(&src, &zip_path).unwrap();

        let manifest = read_manifest(&zip_path).unwrap();
        assert!(manifest.has_config);
        assert_eq!(manifest.config_text.as_deref(), Some("schemaVersion = 1"));
        assert!(manifest.entries.contains(&"sources/lib-a.txt".to_string()));

        let dst = temp_dir("dst");
        import_from(&dst, &zip_path).unwrap();
        assert_eq!(
            fs::read_to_string(dst.join("config.toml")).unwrap(),
            "schemaVersion = 1"
        );
        assert_eq!(
            fs::read_to_string(dst.join("sources").join("lib-a.txt")).unwrap(),
            "https://x"
        );
    }
}
