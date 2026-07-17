// Rendszer-tálcaikon (12. szakasz): aktív letöltés mellett az ablak bezárása
// csak elrejt (a frontend dönt), a letöltés a háttérben fut tovább — az ikon
// menüjéből hozható vissza vagy zárható be végleg. A „Globális frissítés"
// eseményként megy a frontendnek (a frissítési logika ott él).

use tauri::menu::{Menu, MenuItem};
use tauri::tray::{TrayIconBuilder, TrayIconEvent};
use tauri::{App, AppHandle, Emitter, Manager};

fn show_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

pub fn setup(app: &App) -> tauri::Result<()> {
    let show = MenuItem::with_id(app, "show", "Megnyitás", true, None::<&str>)?;
    let refresh = MenuItem::with_id(app, "refresh", "Globális frissítés", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Kilépés", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show, &refresh, &quit])?;

    let mut tray = TrayIconBuilder::with_id("main-tray")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .tooltip("yt-downloader")
        .on_menu_event(|app, event| match event.id.as_ref() {
            "show" => show_main(app),
            "refresh" => {
                show_main(app);
                let _ = app.emit("tray-refresh", ());
            }
            // Valódi kilépés — az ExitRequested handler minden gyerekfolyamatot leállít.
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::DoubleClick { .. } = event {
                show_main(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;
    Ok(())
}
