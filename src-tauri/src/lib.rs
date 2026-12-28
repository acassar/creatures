mod activity;
mod regions;
mod storage;
mod strip;

use std::{
    sync::Mutex,
    thread,
    time::{Duration, Instant},
};

use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, State, WebviewWindow,
};

use regions::Region;

#[derive(Default)]
struct HitRegions(Mutex<Vec<Region>>);

#[tauri::command]
fn set_hit_regions(state: State<'_, HitRegions>, regions: Vec<Region>) {
    if let Ok(mut current) = state.0.lock() {
        *current = regions;
    }
}

#[tauri::command]
fn quit(app: AppHandle) {
    app.exit(0);
}

/// Un moniteur dans la fenêtre, en pixels CSS.
#[derive(Clone, serde::Serialize)]
struct Floor {
    left: f64,
    width: f64,
    lift: f64,
    /// Un plein écran le recouvre.
    covered: bool,
}

fn work_area(monitor: &tauri::Monitor) -> strip::Area {
    let area = monitor.work_area();
    strip::Area {
        x: area.position.x,
        y: area.position.y,
        width: area.size.width,
        height: area.size.height,
    }
}

/// Pose la fenêtre au bas des écrans, au-dessus de la barre des tâches, et donne
/// à l'interface le sol de chacun. Appelée chaque seconde : elle ne bouge la
/// fenêtre que si la disposition a changé.
fn dock(window: &WebviewWindow) -> tauri::Result<()> {
    let mut monitors = window.available_monitors()?;
    let primary = window.primary_monitor()?.map(|m| *m.position());
    monitors.sort_by_key(|m| Some(*m.position()) != primary);
    // Une seule échelle pour la hauteur : la fenêtre ne doit pas osciller quand
    // Windows change la sienne.
    let tallest = monitors
        .iter()
        .map(tauri::Monitor::scale_factor)
        .fold(1.0, f64::max);
    let works: Vec<_> = monitors.iter().map(work_area).collect();
    let Some((wanted, floors)) = strip::span(&works, tallest) else {
        return Ok(());
    };
    let position = window.outer_position()?;
    let size = window.inner_size()?;
    let current = strip::Area {
        x: position.x,
        y: position.y,
        width: size.width,
        height: size.height,
    };
    if current != wanted {
        window.set_position(PhysicalPosition::new(wanted.x, wanted.y))?;
        window.set_size(PhysicalSize::new(wanted.width, wanted.height))?;
    }
    let scale = window.scale_factor()?;
    let full = activity::covered_monitor();
    let covered = |f: &strip::Floor| {
        monitors.iter().any(|m| {
            let at = m.position();
            full == Some((at.x, at.y)) && m.work_area().position.x == wanted.x + f.left
        })
    };
    let floors: Vec<Floor> = floors
        .iter()
        .map(|f| Floor {
            left: f64::from(f.left) / scale,
            width: f64::from(f.width) / scale,
            lift: f64::from(f.lift) / scale,
            covered: covered(f),
        })
        .collect();
    window.emit("floors", floors)?;
    Ok(())
}

/// Les clics traversent la fenêtre, sauf au-dessus des zones annoncées.
/// Donne aussi le battement du jeu.
fn watch_window(app: AppHandle) {
    thread::spawn(move || {
        let mut ignoring = None;
        let mut last_tick = Instant::now();
        loop {
            thread::sleep(Duration::from_millis(40));
            let Some(window) = app.get_webview_window("main") else {
                break;
            };
            if last_tick.elapsed() >= Duration::from_secs(1) {
                last_tick = Instant::now();
                let _ = app.emit("tick", ());
                // Écran branché, résolution ou barre des tâches modifiée : la
                // bande suit.
                let _ = dock(&window);
            }
            let (Ok(cursor), Ok(origin), Ok(scale)) = (
                app.cursor_position(),
                window.inner_position(),
                window.scale_factor(),
            ) else {
                continue;
            };
            let x = (cursor.x - f64::from(origin.x)) / scale;
            let y = (cursor.y - f64::from(origin.y)) / scale;
            let over = app
                .state::<HitRegions>()
                .0
                .lock()
                .map(|r| regions::hit(&r, x, y))
                .unwrap_or(false);
            if ignoring != Some(!over) && window.set_ignore_cursor_events(!over).is_ok() {
                ignoring = Some(!over);
            }
        }
    });
}

fn tray(app: &tauri::App) -> tauri::Result<()> {
    let handle = app.handle();
    let item = |id: &str, label: &str| MenuItem::with_id(handle, id, label, true, None::<&str>);
    let menu = Menu::new(handle)?;
    menu.append(&item("toggle", "Afficher / cacher")?)?;
    menu.append(&item("settings", "Réglages")?)?;
    // Le mode triche disparaît avec la version 1.0.
    if app.package_info().version.major == 0 {
        menu.append(&item("cheats", "Mode triche")?)?;
    }
    menu.append(&item("pause", "Pause / reprise de la détection")?)?;
    menu.append(&item("quit", "Quitter")?)?;

    let mut builder = TrayIconBuilder::new()
        .menu(&menu)
        .tooltip("Créature")
        .on_menu_event(|app, event| match event.id().as_ref() {
            "quit" => {
                // L'interface sauvegarde puis ferme ; sans réponse, on ferme quand même.
                let _ = app.emit("tray", "quit");
                let app = app.clone();
                thread::spawn(move || {
                    thread::sleep(Duration::from_secs(2));
                    app.exit(0);
                });
            }
            id => {
                let _ = app.emit("tray", id);
            }
        });
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder.build(app)?;
    Ok(())
}

pub fn run() {
    tauri::Builder::default()
        // Deux créatures sur la même sauvegarde s'écraseraient : une seule instance.
        // La relancer fait revenir les créatures cachées.
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            let _ = app.emit("tray", "show");
        }))
        // Vérification et installation sont demandées par l'interface.
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(HitRegions::default())
        .invoke_handler(tauri::generate_handler![
            activity::activity,
            storage::load_save,
            storage::write_save,
            storage::backup_save,
            set_hit_regions,
            quit
        ])
        .setup(|app| {
            if let Some(window) = app.get_webview_window("main") {
                dock(&window)?;
                window.set_ignore_cursor_events(true)?;
                window.show()?;
            }
            tray(app)?;
            watch_window(app.handle().clone());
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("impossible de lancer l'application");
}
