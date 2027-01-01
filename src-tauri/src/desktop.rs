//! La fenêtre transparente du bureau, l'icône près de l'horloge et les clics.

use std::{
    collections::HashMap,
    sync::Mutex,
    thread,
    time::{Duration, Instant},
};

use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, State, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder, Wry,
};

use crate::{
    activity,
    regions::{self, Region},
    strip,
};

#[derive(Default)]
pub struct HitRegions(Mutex<Vec<Region>>);

#[tauri::command]
pub fn set_hit_regions(state: State<'_, HitRegions>, regions: Vec<Region>) {
    if let Ok(mut current) = state.0.lock() {
        *current = regions;
    }
}

#[tauri::command]
pub fn quit(app: AppHandle) {
    app.exit(0);
}

/// Le guide dans une fenêtre ordinaire. `async` : créer une fenêtre depuis une
/// commande synchrone bloque Windows.
#[tauri::command]
pub async fn open_guide(app: AppHandle, title: String) -> Result<(), String> {
    let shown = match app.get_webview_window("guide") {
        Some(window) => window
            .set_title(&title)
            .and_then(|()| window.unminimize())
            .and_then(|()| window.set_focus()),
        None => WebviewWindowBuilder::new(&app, "guide", WebviewUrl::App("guide.html".into()))
            .title(title)
            .inner_size(420.0, 720.0)
            .min_inner_size(340.0, 400.0)
            .center()
            .build()
            .map(|_| ()),
    };
    shown.map_err(|e| e.to_string())
}

/// Un lien dans le navigateur par défaut : la vue web n'en ouvre pas elle-même.
/// Seules les invitations Discord et la page de connexion du serveur passent.
#[tauri::command]
pub fn open_link(url: String) -> Result<(), String> {
    if !allowed_link(&url) {
        return Err("lien refusé".into());
    }
    let opener = if cfg!(windows) {
        "explorer"
    } else {
        "xdg-open"
    };
    std::process::Command::new(opener)
        .arg(url)
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

/// `https://discord.gg/<code>`, ou `https://<serveur>/discord/aller/<hexadécimal>` :
/// ni paramètres ni caractères que l'explorateur pourrait comprendre autrement.
fn allowed_link(url: &str) -> bool {
    let plain = |text: &str, extra: &str| {
        !text.is_empty()
            && text
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || extra.contains(c))
    };
    if let Some(code) = url.strip_prefix("https://discord.gg/") {
        return plain(code, "");
    }
    url.strip_prefix("https://")
        .and_then(|rest| rest.split_once("/discord/aller/"))
        .is_some_and(|(host, state)| {
            plain(host, ".-:") && !state.is_empty() && state.chars().all(|c| c.is_ascii_hexdigit())
        })
}

/// Les entrées du menu, gardées pour les traduire.
pub struct TrayItems(Vec<MenuItem<Wry>>);

/// L'interface connaît la langue choisie : elle donne les libellés, par identifiant.
#[tauri::command]
pub fn set_tray_labels(items: State<'_, TrayItems>, labels: HashMap<String, String>) {
    for item in &items.0 {
        if let Some(label) = labels.get(item.id().as_ref()) {
            let _ = item.set_text(label);
        }
    }
}

/// Un moniteur dans la fenêtre, en pixels CSS.
#[derive(Clone, serde::Serialize)]
struct Floor {
    left: f64,
    width: f64,
    lift: f64,
    /// Un plein écran le recouvre.
    covered: bool,
    /// L'écran principal : le menu général s'y ouvre.
    primary: bool,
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
    let main = |f: &strip::Floor| {
        monitors.iter().any(|m| {
            Some(*m.position()) == primary && m.work_area().position.x == wanted.x + f.left
        })
    };
    let floors: Vec<Floor> = floors
        .iter()
        .map(|f| Floor {
            left: f64::from(f.left) / scale,
            width: f64::from(f.width) / scale,
            lift: f64::from(f.lift) / scale,
            covered: covered(f),
            primary: main(f),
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
    // En français jusqu'à ce que l'interface soit chargée.
    let mut entries = vec![("toggle", "Afficher / cacher"), ("settings", "Réglages")];
    entries.push(("pause", "Pause / reprise de la détection"));
    entries.push(("quit", "Quitter"));
    let menu = Menu::new(handle)?;
    let mut items = Vec::new();
    for (id, label) in entries {
        let item = MenuItem::with_id(handle, id, label, true, None::<&str>)?;
        menu.append(&item)?;
        items.push(item);
    }
    app.manage(TrayItems(items));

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

pub fn setup(app: &mut tauri::App) -> tauri::Result<()> {
    if let Some(window) = app.get_webview_window("main") {
        dock(&window)?;
        window.set_ignore_cursor_events(true)?;
        window.show()?;
    }
    tray(app)?;
    watch_window(app.handle().clone());
    Ok(())
}

#[cfg(test)]
mod link_tests {
    use super::allowed_link;

    #[test]
    fn only_discord_invites_and_the_sign_in_page_open() {
        assert!(allowed_link("https://discord.gg/7CBfyQEbKS"));
        assert!(allowed_link("https://jeu.example.fr/discord/aller/0a1b"));
        assert!(!allowed_link("https://jeu.example.fr/autre"));
        assert!(!allowed_link(
            "https://jeu.example.fr/discord/aller/0a1b?x=1"
        ));
        assert!(!allowed_link("https://a@b.fr/discord/aller/0a1b"));
        assert!(!allowed_link("http://jeu.example.fr/discord/aller/0a1b"));
        assert!(!allowed_link("file:///discord/aller/0a1b"));
    }
}
