mod backup;
mod data_fs;
mod managed;
mod process;
mod scheduler;
mod storage;
mod support;
mod tools;
mod tray;
mod ytdlp;

use tauri::AppHandle;
use tauri_plugin_opener::OpenerExt;

/// Az aktuális tárolási mód és a feloldott adatkönyvtár lekérése.
#[tauri::command]
fn get_storage_info(app: AppHandle) -> Result<storage::StorageInfo, String> {
    storage::resolve(&app)
}

/// Az adatkönyvtár megnyitása a Windows Fájlkezelőben.
#[tauri::command]
fn open_data_dir(app: AppHandle) -> Result<(), String> {
    let info = storage::resolve(&app)?;
    app.opener()
        .open_path(info.data_dir, None::<&str>)
        .map_err(|e| format!("Nem sikerült megnyitni az adatkönyvtárat: {e}"))
}

/// Tetszőleges helyi mappa vagy fájl megnyitása a rendszer alapértelmezett kezelőjével
/// (pl. könyvtár célmappája a Fájlkezelőben). Nem shell-hívás — az OS opener nyitja.
#[tauri::command]
fn open_path(app: AppHandle, path: String) -> Result<(), String> {
    app.opener()
        .open_path(path, None::<&str>)
        .map_err(|e| format!("Nem sikerült megnyitni: {e}"))
}

/// Külső URL megnyitása az alapértelmezett böngészőben (csak http/https).
#[tauri::command]
fn open_external_url(app: AppHandle, url: String) -> Result<(), String> {
    if !(url.starts_with("http://") || url.starts_with("https://")) {
        return Err("Csak http/https URL nyitható meg".to_string());
    }
    app.opener()
        .open_url(url, None::<&str>)
        .map_err(|e| format!("Nem sikerült megnyitni az URL-t: {e}"))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut builder = tauri::Builder::default();

    // egy példány fusson: második indításnál a meglévő ablak kap fókuszt
    #[cfg(desktop)]
    {
        // Aláírt automatikus frissítés (11. szakasz) + újraindítás a telepítés után.
        builder = builder
            .plugin(tauri_plugin_updater::Builder::new().build())
            .plugin(tauri_plugin_process::init());
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            use tauri::{Emitter, Manager};
            // Ütemezett indítás futó app mellett: nem fókuszálunk, csak frissítünk.
            if args.iter().any(|a| a == scheduler::SCHEDULED_FLAG) {
                let _ = app.emit("scheduled-refresh", ());
                return;
            }
            if let Some(window) = app.get_webview_window("main") {
                // Tálcára rejtett ablaknál is: előhozás + fókusz.
                let _ = window.show();
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }));
    }

    let app = builder
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .manage(process::ProcessRegistry::default())
        .setup(|app| {
            tray::setup(app)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_storage_info,
            open_data_dir,
            open_path,
            open_external_url,
            data_fs::read_config,
            data_fs::write_config,
            data_fs::read_source_list,
            data_fs::write_source_list,
            data_fs::read_cache,
            data_fs::write_cache,
            data_fs::path_exists,
            data_fs::read_history,
            data_fs::append_history,
            data_fs::clear_history,
            backup::export_backup,
            support::export_support_bundle,
            backup::read_backup_manifest,
            backup::import_backup,
            tools::check_environment,
            managed::managed_status,
            managed::managed_latest,
            managed::managed_install,
            managed::managed_activate,
            managed::managed_remove,
            scheduler::scheduled_task_exists,
            scheduler::scheduled_task_set,
            scheduler::scheduled_task_remove,
            scheduler::launch_args,
            process::cancel_process,
            process::run_self_test,
            ytdlp::run_ytdlp,
            ytdlp::fetch_metadata,
            ytdlp::fetch_playlist,
            ytdlp::library_archive_path
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    // Kilépéskor minden futó gyerekfolyamat leáll — nincs árva yt-dlp/ffmpeg.
    app.run(|app_handle, event| {
        if let tauri::RunEvent::ExitRequested { .. } = event {
            process::kill_all(app_handle);
        }
    });
}
