// Support-csomag (9/4): a frontend által összeállított, MÁR kitakart szöveges
// fájlok ZIP-be írása. A tartalom-döntés (mi kerül bele, titkok kitakarása) a
// TS-oldalon él (core/diagnostics), ez a réteg csak becsomagol.

use std::fs::File;
use std::io::Write;
use std::path::Path;

use zip::write::SimpleFileOptions;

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

#[tauri::command]
pub fn export_support_bundle(dest: String, files: Vec<BundleFile>) -> Result<(), String> {
    write_text_bundle(Path::new(&dest), &files)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::backup::read_manifest;
    use std::fs;

    fn temp_dir(tag: &str) -> std::path::PathBuf {
        let dir = std::env::temp_dir().join(format!("ytdl-sup-{}-{}", std::process::id(), tag));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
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
}
