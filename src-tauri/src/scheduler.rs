// Windows Task Scheduler integráció (12. szakasz): napi ütemezett frissítés az
// app futása nélkül is — a feladat a saját exe-t indítja `--scheduled-refresh`
// flaggel, a frissítési logika a frontendben fut. Nincs shell-string: a schtasks
// mindig argumentumlistával fut. A feladat léte az igazságforrás (exit code),
// a lokalizált schtasks-kimenetet nem parsoljuk.

use std::process::Command;

use crate::process::no_window;

const TASK_NAME: &str = "yt-downloader-scheduled-refresh";

/// A CLI-flag, amit az ütemezett indítás ad át (a frontend erre frissít).
pub const SCHEDULED_FLAG: &str = "--scheduled-refresh";

fn schtasks(args: &[&str]) -> Result<bool, String> {
    let mut cmd = Command::new("schtasks");
    cmd.args(args);
    no_window(&mut cmd);
    let status = cmd
        .status()
        .map_err(|e| format!("A schtasks nem futtatható: {e}"))?;
    Ok(status.success())
}

fn valid_time(time: &str) -> bool {
    let parts: Vec<&str> = time.split(':').collect();
    if parts.len() != 2 {
        return false;
    }
    let (h, m) = (parts[0].parse::<u8>(), parts[1].parse::<u8>());
    matches!((h, m), (Ok(h), Ok(m)) if h < 24 && m < 60)
}

/// Létezik-e az ütemezett feladat (a UI állapotához).
#[tauri::command]
pub fn scheduled_task_exists() -> bool {
    schtasks(&["/Query", "/TN", TASK_NAME]).unwrap_or(false)
}

/// Napi ütemezett frissítés létrehozása/átállítása a megadott időpontra (HH:MM).
#[tauri::command]
pub fn scheduled_task_set(time: String) -> Result<(), String> {
    if !valid_time(&time) {
        return Err("Érvénytelen időpont (HH:MM formátum kell)".to_string());
    }
    let exe =
        std::env::current_exe().map_err(|e| format!("Az exe útvonala nem oldható fel: {e}"))?;
    // A /TR értéke egyetlen argumentum; az exe-t idézőjelezzük a szóközös utak miatt.
    let tr = format!("\"{}\" {SCHEDULED_FLAG}", exe.to_string_lossy());
    let ok = schtasks(&[
        "/Create", "/F", "/SC", "DAILY", "/ST", &time, "/TN", TASK_NAME, "/TR", &tr,
    ])?;
    if ok {
        Ok(())
    } else {
        Err("A feladat létrehozása sikertelen (schtasks hibakód)".to_string())
    }
}

/// Az ütemezett feladat törlése (ha nincs, az nem hiba).
#[tauri::command]
pub fn scheduled_task_remove() -> Result<(), String> {
    if !scheduled_task_exists() {
        return Ok(());
    }
    let ok = schtasks(&["/Delete", "/F", "/TN", TASK_NAME])?;
    if ok {
        Ok(())
    } else {
        Err("A feladat törlése sikertelen (schtasks hibakód)".to_string())
    }
}

/// Az indítási argumentumok (a frontend a --scheduled-refresh flagre frissít).
#[tauri::command]
pub fn launch_args() -> Vec<String> {
    std::env::args().collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_time_format() {
        assert!(valid_time("03:30"));
        assert!(valid_time("23:59"));
        assert!(valid_time("0:5"));
        assert!(!valid_time("24:00"));
        assert!(!valid_time("12:60"));
        assert!(!valid_time("12"));
        assert!(!valid_time("ab:cd"));
        assert!(!valid_time("12:30:00"));
    }
}
