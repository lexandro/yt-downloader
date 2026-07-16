// Folyamatkezelés: streamelő spawn (stdout/stderr soronként eventként), azonosító
// alapú megszakítás, gyerekfolyamat-nyilvántartás és kilépéskori takarítás
// (nincs árva folyamat). A frontend nem indíthat tetszőleges executable-t —
// csak a nevesített parancsokat (allowlist), az elérési utat a Rust oldal oldja fel.

use std::collections::HashMap;
use std::io::{BufRead, BufReader, Read};
use std::path::Path;
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;
use std::thread;

use tauri::{AppHandle, Emitter, Manager};

#[derive(Default)]
pub struct ProcessRegistry {
    children: Mutex<HashMap<u64, Child>>,
    counter: AtomicU64,
}

/// CREATE_NO_WINDOW Windowson: ne villanjon fel konzolablak az alfolyamatoknál.
pub fn no_window(cmd: &mut Command) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000);
    }
    #[cfg(not(windows))]
    let _ = cmd;
}

#[derive(Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct OutputEvent {
    id: u64,
    stream: String,
    line: String,
}

#[derive(Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct ExitEvent {
    id: u64,
    code: Option<i32>,
    success: bool,
}

fn reader_thread<R: Read + Send + 'static>(
    app: AppHandle,
    id: u64,
    stream: &'static str,
    reader: R,
) -> thread::JoinHandle<()> {
    thread::spawn(move || {
        let buf = BufReader::new(reader);
        for line in buf.lines().map_while(Result::ok) {
            let _ = app.emit(
                "process-output",
                OutputEvent {
                    id,
                    stream: stream.to_string(),
                    line,
                },
            );
        }
    })
}

/// Egy felderített executable indítása argumentumlistával. Streamel és nyilvántartja.
pub fn spawn(app: &AppHandle, program: &Path, args: &[String]) -> Result<u64, String> {
    let mut cmd = Command::new(program);
    cmd.args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    // A yt-dlp (Python) alapból a Windows-kódlapon (cp1252) ír; az ékezetes/unicode
    // cim/utvonal ilyenkor "[Errno 22] Invalid argument"-tal elszall. UTF-8 kimenet
    // kenyszeritese ezt megoldja (nem-Python folyamatra artalmatlan).
    cmd.env("PYTHONUTF8", "1");
    cmd.env("PYTHONIOENCODING", "utf-8");
    no_window(&mut cmd);

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("A folyamat indítása sikertelen: {e}"))?;

    let registry = app.state::<ProcessRegistry>();
    let id = registry.counter.fetch_add(1, Ordering::SeqCst) + 1;

    let stdout = child.stdout.take();
    let stderr = child.stderr.take();
    registry.children.lock().unwrap().insert(id, child);

    let h_out = stdout.map(|s| reader_thread(app.clone(), id, "stdout", s));
    let h_err = stderr.map(|s| reader_thread(app.clone(), id, "stderr", s));

    let app_waiter = app.clone();
    thread::spawn(move || {
        // A pipe-ok EOF-ig olvasása után a folyamat kilépőben van.
        if let Some(h) = h_out {
            let _ = h.join();
        }
        if let Some(h) = h_err {
            let _ = h.join();
        }
        // A gyerek kivétele a nyilvántartásból és reap-elése (már nem blokkol).
        let child = app_waiter
            .state::<ProcessRegistry>()
            .children
            .lock()
            .unwrap()
            .remove(&id);
        let (code, success) = match child {
            Some(mut c) => match c.wait() {
                Ok(s) => (s.code(), s.success()),
                Err(_) => (None, false),
            },
            None => (None, false),
        };
        let _ = app_waiter.emit("process-exit", ExitEvent { id, code, success });
    });

    Ok(id)
}

/// Az összes futó gyerekfolyamat leállítása (kilépéskor — nincs árva folyamat).
pub fn kill_all(app: &AppHandle) {
    if let Some(registry) = app.try_state::<ProcessRegistry>() {
        let mut map = registry.children.lock().unwrap();
        for (_, child) in map.iter_mut() {
            let _ = child.kill();
        }
        map.clear();
    }
}

// — Tauri command-ok —

/// Egy folyamat megszakítása azonosító alapján.
#[tauri::command]
pub fn cancel_process(app: AppHandle, id: u64) -> Result<(), String> {
    let registry = app.state::<ProcessRegistry>();
    let mut map = registry.children.lock().unwrap();
    if let Some(child) = map.get_mut(&id) {
        let _ = child.kill(); // már kilépett folyamatnál a hibát elnyeljük
    }
    Ok(())
}

/// Tesztfolyamat: néhány másodpercig streamelő, megszakítható parancs, hogy a
/// folyamatréteg (indítás/stream/cancel) végponttól végpontig kipróbálható legyen.
#[tauri::command]
pub fn run_self_test(app: AppHandle) -> Result<u64, String> {
    #[cfg(windows)]
    let (program, args) = ("ping", vec!["-n".into(), "6".into(), "127.0.0.1".into()]);
    #[cfg(not(windows))]
    let (program, args) = ("ping", vec!["-c".into(), "6".into(), "127.0.0.1".into()]);
    spawn(&app, Path::new(program), &args)
}
