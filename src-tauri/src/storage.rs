// Tárolási mód feloldása: portable (executable melletti `data/`) vagy telepített
// (Windows user app-data). A tiszta döntési logika (detect_mode, data_dir_for)
// FS-független és tesztelt; a glue (`resolve`) gyűjti a bemeneteket az env-ből.

use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum StorageMode {
    Portable,
    Installed,
}

impl StorageMode {
    fn as_str(self) -> &'static str {
        match self {
            StorageMode::Portable => "portable",
            StorageMode::Installed => "installed",
        }
    }
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageInfo {
    pub mode: String,
    pub data_dir: String,
    pub writable: bool,
}

/// Tiszta döntés: portable, ha a `--portable` kapcsoló megvan VAGY a jelzőfájl ott van.
pub fn detect_mode(forced_portable: bool, flag_present: bool) -> StorageMode {
    if forced_portable || flag_present {
        StorageMode::Portable
    } else {
        StorageMode::Installed
    }
}

/// Tiszta útvonal-képzés: portable → az executable melletti `data`, telepített →
/// a megadott user app-data könyvtár.
pub fn data_dir_for(mode: StorageMode, exe_dir: &Path, installed_dir: &Path) -> PathBuf {
    match mode {
        StorageMode::Portable => exe_dir.join("data"),
        StorageMode::Installed => installed_dir.to_path_buf(),
    }
}

/// Írhatóság próbája: ideiglenes fájl létrehozása és törlése a könyvtárban.
fn is_writable(dir: &Path) -> bool {
    let probe = dir.join(".write-probe");
    match fs::write(&probe, b"") {
        Ok(()) => {
            let _ = fs::remove_file(&probe);
            true
        }
        Err(_) => false,
    }
}

/// A tárolási mód és az adatkönyvtár feloldása az AppHandle és az env alapján.
fn resolve_mode_and_dir(app: &AppHandle) -> Result<(StorageMode, PathBuf), String> {
    let exe_dir = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(Path::to_path_buf))
        .ok_or_else(|| "Nem sikerült feloldani az executable könyvtárát".to_string())?;

    let forced_portable = std::env::args().any(|a| a == "--portable");
    let flag_present = exe_dir.join("portable.flag").exists();
    let mode = detect_mode(forced_portable, flag_present);

    let installed_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Nem sikerült feloldani az app-data könyvtárat: {e}"))?;

    Ok((mode, data_dir_for(mode, &exe_dir, &installed_dir)))
}

/// A feloldott, létező adatkönyvtár (létrehozza, ha hiányzik). A fájlműveletek ezt használják.
pub fn data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let (_, dir) = resolve_mode_and_dir(app)?;
    fs::create_dir_all(&dir)
        .map_err(|e| format!("Nem sikerült létrehozni az adatkönyvtárat: {e}"))?;
    Ok(dir)
}

/// A tényleges tárolási állapot (mód, út, írhatóság) a frontend számára.
pub fn resolve(app: &AppHandle) -> Result<StorageInfo, String> {
    let (mode, _) = resolve_mode_and_dir(app)?;
    let dir = data_dir(app)?;
    Ok(StorageInfo {
        mode: mode.as_str().to_string(),
        data_dir: dir.to_string_lossy().to_string(),
        writable: is_writable(&dir),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn forced_flag_selects_portable() {
        assert_eq!(detect_mode(true, false), StorageMode::Portable);
        assert_eq!(detect_mode(false, true), StorageMode::Portable);
        assert_eq!(detect_mode(true, true), StorageMode::Portable);
    }

    #[test]
    fn no_signal_selects_installed() {
        assert_eq!(detect_mode(false, false), StorageMode::Installed);
    }

    #[test]
    fn portable_dir_is_next_to_exe() {
        let exe = Path::new("C:/App");
        let installed = Path::new("C:/Users/x/AppData/Roaming/app");
        assert_eq!(
            data_dir_for(StorageMode::Portable, exe, installed),
            PathBuf::from("C:/App/data")
        );
    }

    #[test]
    fn installed_dir_uses_app_data() {
        let exe = Path::new("C:/App");
        let installed = Path::new("C:/Users/x/AppData/Roaming/app");
        assert_eq!(
            data_dir_for(StorageMode::Installed, exe, installed),
            installed.to_path_buf()
        );
    }
}
