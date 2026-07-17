// Biztonságos, atomi fájlműveletek a data könyvtáron belül. A konfiguráció
// szemantikáját (parse/validate/migrate) a frontend TS-oldala végzi; ide már
// ellenőrzött szöveg érkezik, ez a réteg a durabilis írásért felel.

use std::fs;
use std::path::{Path, PathBuf};
use tauri::AppHandle;

use crate::storage;

/// A könyvtár-azonosító csak biztonságos karaktereket tartalmazhat — így a
/// `sources/<id>.txt` nem törhet ki a data könyvtárból (path traversal ellen).
pub fn validate_id(id: &str) -> Result<(), String> {
    if id.is_empty() {
        return Err("Üres könyvtár-azonosító".to_string());
    }
    if id
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
    {
        Ok(())
    } else {
        Err(format!("Érvénytelen könyvtár-azonosító: {id}"))
    }
}

fn with_suffix(path: &Path, suffix: &str) -> PathBuf {
    let mut s = path.as_os_str().to_owned();
    s.push(suffix);
    PathBuf::from(s)
}

/// Atomi írás: temp fájl → visszaolvasás-ellenőrzés → meglévő `.bak` mentése →
/// atomi rename. Hiba esetén a meglévő fájl érintetlen marad.
pub fn atomic_write(target: &Path, contents: &str) -> Result<(), String> {
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Könyvtár létrehozása sikertelen: {e}"))?;
    }
    let tmp = with_suffix(target, ".tmp");
    fs::write(&tmp, contents).map_err(|e| format!("Ideiglenes fájl írása sikertelen: {e}"))?;

    // integritás-ellenőrzés: a temp visszaolvasva egyezzen az írttal
    let readback =
        fs::read_to_string(&tmp).map_err(|e| format!("Ellenőrző visszaolvasás sikertelen: {e}"))?;
    if readback != contents {
        let _ = fs::remove_file(&tmp);
        return Err("Integritás-ellenőrzés sikertelen az íráskor".to_string());
    }

    // a meglévő érvényes fájl mentése .bak-ba a csere előtt
    if target.exists() {
        let bak = with_suffix(target, ".bak");
        fs::copy(target, &bak).map_err(|e| format!("Biztonsági mentés sikertelen: {e}"))?;
    }

    fs::rename(&tmp, target).map_err(|e| format!("Atomi csere sikertelen: {e}"))?;
    Ok(())
}

fn read_optional(path: &Path) -> Result<Option<String>, String> {
    if path.exists() {
        fs::read_to_string(path)
            .map(Some)
            .map_err(|e| format!("Fájl olvasása sikertelen: {e}"))
    } else {
        Ok(None)
    }
}

// — Tauri command-ok —

#[tauri::command]
pub fn read_config(app: AppHandle) -> Result<Option<String>, String> {
    let dir = storage::data_dir(&app)?;
    read_optional(&dir.join("config.toml"))
}

#[tauri::command]
pub fn write_config(app: AppHandle, text: String) -> Result<(), String> {
    let dir = storage::data_dir(&app)?;
    atomic_write(&dir.join("config.toml"), &text)
}

#[tauri::command]
pub fn read_source_list(app: AppHandle, id: String) -> Result<Option<String>, String> {
    validate_id(&id)?;
    let dir = storage::data_dir(&app)?;
    read_optional(&dir.join("sources").join(format!("{id}.txt")))
}

#[tauri::command]
pub fn write_source_list(app: AppHandle, id: String, text: String) -> Result<(), String> {
    validate_id(&id)?;
    let dir = storage::data_dir(&app)?;
    atomic_write(&dir.join("sources").join(format!("{id}.txt")), &text)
}

/// Egy könyvtár médialista-cache-e (cache/<id>.json) — állapot + metaadat perzisztálás.
#[tauri::command]
pub fn read_cache(app: AppHandle, id: String) -> Result<Option<String>, String> {
    validate_id(&id)?;
    let dir = storage::data_dir(&app)?;
    read_optional(&dir.join("cache").join(format!("{id}.json")))
}

#[tauri::command]
pub fn write_cache(app: AppHandle, id: String, text: String) -> Result<(), String> {
    validate_id(&id)?;
    let dir = storage::data_dir(&app)?;
    atomic_write(&dir.join("cache").join(format!("{id}.json")), &text)
}

/// Létezik-e a megadott elérési út (hiányzó-fájl felismeréshez).
#[tauri::command]
pub fn path_exists(path: String) -> bool {
    !path.is_empty() && Path::new(&path).exists()
}

// — Letöltési előzmények (runtime/history.jsonl) —

fn history_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(storage::data_dir(app)?
        .join("runtime")
        .join("history.jsonl"))
}

/// Egy sor hozzáfűzése a fájlhoz (a szülőkönyvtárat létrehozza). Szándékosan nem
/// atomi írás: append-only fájl, a JSONL-olvasó a sérült sort átugorja, így egy
/// félbeszakadt írás sem veszélyezteti a korábbi bejegyzéseket.
pub fn append_line(path: &Path, line: &str) -> Result<(), String> {
    use std::io::Write;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Könyvtár létrehozása sikertelen: {e}"))?;
    }
    let mut file = fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(path)
        .map_err(|e| format!("Előzményfájl megnyitása sikertelen: {e}"))?;
    // Egy bejegyzés = egy sor; a beágyazott sortörés a JSONL-t törné, ezért szűrjük.
    writeln!(file, "{}", line.replace(['\r', '\n'], " "))
        .map_err(|e| format!("Előzmény írása sikertelen: {e}"))
}

/// A teljes előzményfájl nyers tartalma (JSONL), vagy None, ha még nincs.
#[tauri::command]
pub fn read_history(app: AppHandle) -> Result<Option<String>, String> {
    read_optional(&history_path(&app)?)
}

/// Egy előzmény-bejegyzés (egy JSON-sor) hozzáfűzése.
#[tauri::command]
pub fn append_history(app: AppHandle, line: String) -> Result<(), String> {
    append_line(&history_path(&app)?, &line)
}

/// Az előzmények törlése (a fájl eltávolítása).
#[tauri::command]
pub fn clear_history(app: AppHandle) -> Result<(), String> {
    let path = history_path(&app)?;
    if path.exists() {
        fs::remove_file(&path).map_err(|e| format!("Előzmények törlése sikertelen: {e}"))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(tag: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("ytdl-test-{}-{}", std::process::id(), tag));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn valid_ids_pass_and_unsafe_ids_fail() {
        assert!(validate_id("lib-jazz_01").is_ok());
        assert!(validate_id("").is_err());
        assert!(validate_id("../etc").is_err());
        assert!(validate_id("a/b").is_err());
        assert!(validate_id("a.b").is_err());
    }

    #[test]
    fn atomic_write_creates_file_without_backup_first_time() {
        let dir = temp_dir("first");
        let target = dir.join("config.toml");
        atomic_write(&target, "v1").unwrap();
        assert_eq!(fs::read_to_string(&target).unwrap(), "v1");
        assert!(!with_suffix(&target, ".bak").exists());
    }

    #[test]
    fn atomic_write_backs_up_previous_content() {
        let dir = temp_dir("backup");
        let target = dir.join("config.toml");
        atomic_write(&target, "v1").unwrap();
        atomic_write(&target, "v2").unwrap();
        assert_eq!(fs::read_to_string(&target).unwrap(), "v2");
        assert_eq!(
            fs::read_to_string(with_suffix(&target, ".bak")).unwrap(),
            "v1"
        );
        assert!(!with_suffix(&target, ".tmp").exists());
    }

    #[test]
    fn append_line_creates_parent_and_appends_in_order() {
        let dir = temp_dir("history");
        let target = dir.join("runtime").join("history.jsonl");
        append_line(&target, r#"{"a":1}"#).unwrap();
        append_line(&target, r#"{"b":2}"#).unwrap();
        assert_eq!(
            fs::read_to_string(&target).unwrap(),
            "{\"a\":1}\n{\"b\":2}\n"
        );
    }

    #[test]
    fn append_line_flattens_embedded_newlines() {
        let dir = temp_dir("history-nl");
        let target = dir.join("history.jsonl");
        append_line(&target, "bad\r\nline").unwrap();
        assert_eq!(fs::read_to_string(&target).unwrap(), "bad  line\n");
    }
}
