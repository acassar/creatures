//! Collecteur d'activité. Le nom du programme au premier plan reste ici : seule
//! sa catégorie est transmise à l'interface, et rien n'est conservé.

use serde::Serialize;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Category {
    Code,
    Game,
    Creative,
    Other,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    idle_seconds: u32,
    category: Category,
    music: bool,
    fullscreen: bool,
}

const CODE: &[&str] = &[
    "code",
    "code - insiders",
    "cursor",
    "codium",
    "devenv",
    "rider64",
    "idea64",
    "webstorm64",
    "phpstorm64",
    "pycharm64",
    "clion64",
    "goland64",
    "rustrover64",
    "studio64",
    "sublime_text",
    "notepad++",
    "nvim-qt",
    "neovide",
    "zed",
    "windowsterminal",
    "cmd",
    "powershell",
    "pwsh",
    "wezterm-gui",
    "alacritty",
    "mintty",
    "conhost",
];

const CREATIVE: &[&str] = &[
    "photoshop",
    "illustrator",
    "indesign",
    "afterfx",
    "adobe premiere pro",
    "lightroom",
    "blender",
    "krita",
    "gimp",
    "gimp-2.10",
    "gimp-3",
    "inkscape",
    "aseprite",
    "libresprite",
    "figma",
    "clipstudiopaint",
    "resolve",
    "obs64",
    "audacity",
    "reaper",
    "fl64",
    "ableton",
    "unity",
    "unrealeditor",
    "godot",
    "affinity",
    "photo",
    "designer",
    "paintdotnet",
    "mspaint",
];

/// Dossiers dans lesquels les boutiques installent les jeux.
const GAME_DIRS: &[&str] = &[
    "\\steamapps\\common\\",
    "\\epic games\\",
    "\\riot games\\",
    "\\xboxgames\\",
    "\\gog galaxy\\games\\",
    "\\ea games\\",
    "\\ubisoft game launcher\\games\\",
];

/// Lanceurs rangés dans ces dossiers : ce ne sont pas des jeux.
const LAUNCHERS: &[&str] = &[
    "epicgameslauncher",
    "epicwebhelper",
    "riot client",
    "riotclientservices",
    "riotclientcrashhandler",
    "riotclientux",
    "leagueclientux",
];

fn stem(name: &str) -> &str {
    name.strip_suffix(".exe").unwrap_or(name)
}

/// `path` est le chemin Windows du programme ; `games`, la liste ajoutée à la main.
#[cfg_attr(not(windows), allow(dead_code))]
pub fn classify(path: &str, games: &[String]) -> Category {
    let path = path.to_lowercase();
    let file = path.rsplit('\\').next().unwrap_or_default();
    let name = stem(file);
    if games.iter().any(|g| stem(&g.trim().to_lowercase()) == name) {
        Category::Game
    } else if CODE.contains(&name) {
        Category::Code
    } else if CREATIVE.contains(&name) {
        Category::Creative
    } else if !LAUNCHERS.contains(&name) && GAME_DIRS.iter().any(|d| path.contains(d)) {
        Category::Game
    } else {
        Category::Other
    }
}

/// `async` pour ne pas bloquer le fil de la fenêtre pendant la lecture du média.
#[tauri::command]
pub async fn activity(window: tauri::WebviewWindow, games: Vec<String>, paused: bool) -> Snapshot {
    platform::snapshot(&window, &games, paused)
}

/// Coin haut gauche du moniteur qu'un plein écran recouvre.
pub fn covered_monitor() -> Option<(i32, i32)> {
    platform::covered_monitor()
}

#[cfg(not(windows))]
mod platform {
    use super::{Category, Snapshot};

    /// Seul Windows est pris en charge en V1.
    pub fn snapshot(_own: &tauri::WebviewWindow, _games: &[String], _paused: bool) -> Snapshot {
        Snapshot {
            idle_seconds: 0,
            category: Category::Other,
            music: false,
            fullscreen: false,
        }
    }

    pub fn covered_monitor() -> Option<(i32, i32)> {
        None
    }
}

#[cfg(windows)]
mod platform {
    use super::{classify, Category, Snapshot};
    use windows::{
        core::PWSTR,
        Media::{
            Control::{
                GlobalSystemMediaTransportControlsSessionManager as Sessions,
                GlobalSystemMediaTransportControlsSessionPlaybackStatus as Status,
            },
            MediaPlaybackType,
        },
        Win32::{
            Foundation::{CloseHandle, HWND, RECT},
            Graphics::Gdi::{
                GetMonitorInfoW, MonitorFromWindow, HMONITOR, MONITORINFO, MONITOR_DEFAULTTONEAREST,
            },
            System::{
                SystemInformation::GetTickCount,
                Threading::{
                    GetCurrentProcessId, OpenProcess, QueryFullProcessImageNameW,
                    PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION,
                },
            },
            UI::{
                Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO},
                WindowsAndMessaging::{
                    GetClassNameW, GetForegroundWindow, GetWindowLongW, GetWindowRect,
                    GetWindowThreadProcessId, GWL_STYLE, WS_CAPTION,
                },
            },
        },
    };

    pub fn snapshot(own: &tauri::WebviewWindow, games: &[String], paused: bool) -> Snapshot {
        // SAFETY : lecture seule de l'état de la fenêtre au premier plan.
        let window = unsafe { GetForegroundWindow() };
        Snapshot {
            idle_seconds: idle_seconds(),
            // En pause, le programme au premier plan n'est même pas lu.
            category: if paused {
                Category::Other
            } else {
                program_path(window).map_or(Category::Other, |p| classify(&p, games))
            },
            music: !paused && music_playing().unwrap_or(false),
            fullscreen: own.hwnd().is_ok_and(|own| {
                // SAFETY : lecture seule du moniteur de notre fenêtre.
                let monitor = unsafe { MonitorFromWindow(HWND(own.0), MONITOR_DEFAULTTONEAREST) };
                covered(window).is_some_and(|(covered, _)| covered == monitor)
            }),
        }
    }

    /// Coin haut gauche du moniteur qu'une application en plein écran recouvre.
    pub fn covered_monitor() -> Option<(i32, i32)> {
        // SAFETY : lecture seule de l'état de la fenêtre au premier plan.
        covered(unsafe { GetForegroundWindow() }).map(|(_, screen)| (screen.left, screen.top))
    }

    fn idle_seconds() -> u32 {
        let mut info = LASTINPUTINFO {
            cbSize: size_of::<LASTINPUTINFO>() as u32,
            dwTime: 0,
        };
        // SAFETY : la structure est initialisée avec sa taille.
        unsafe {
            if GetLastInputInfo(&mut info).as_bool() {
                GetTickCount().wrapping_sub(info.dwTime) / 1000
            } else {
                0
            }
        }
    }

    fn process_id(window: HWND) -> u32 {
        let mut pid = 0;
        // SAFETY : `pid` est une destination valide ; une fenêtre nulle donne 0.
        unsafe { GetWindowThreadProcessId(window, Some(&mut pid)) };
        pid
    }

    fn program_path(window: HWND) -> Option<String> {
        let pid = process_id(window);
        if pid == 0 {
            return None;
        }
        let mut buffer = [0u16; 1024];
        let mut length = buffer.len() as u32;
        // SAFETY : le tampon et sa longueur correspondent ; le handle est refermé.
        unsafe {
            let process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
            let result = QueryFullProcessImageNameW(
                process,
                PROCESS_NAME_WIN32,
                PWSTR(buffer.as_mut_ptr()),
                &mut length,
            );
            let _ = CloseHandle(process);
            result.ok()?;
        }
        Some(String::from_utf16_lossy(&buffer[..length as usize]))
    }

    /// Le moniteur, et son rectangle, qu'une autre application couvre tout entier
    /// sans barre de titre.
    fn covered(window: HWND) -> Option<(HMONITOR, RECT)> {
        // SAFETY : toutes les destinations sont valides et dimensionnées.
        unsafe {
            if window.is_invalid() || process_id(window) == GetCurrentProcessId() {
                return None;
            }
            let mut class = [0u16; 32];
            let length = GetClassNameW(window, &mut class) as usize;
            // Le bureau lui-même couvre tout l'écran.
            if matches!(
                String::from_utf16_lossy(&class[..length]).as_str(),
                "Progman" | "WorkerW"
            ) {
                return None;
            }
            let style = GetWindowLongW(window, GWL_STYLE) as u32;
            if style & WS_CAPTION.0 == WS_CAPTION.0 {
                return None;
            }
            let mut rect = RECT::default();
            let mut info = MONITORINFO {
                cbSize: size_of::<MONITORINFO>() as u32,
                ..Default::default()
            };
            let monitor = MonitorFromWindow(window, MONITOR_DEFAULTTONEAREST);
            if GetWindowRect(window, &mut rect).is_err()
                || !GetMonitorInfoW(monitor, &mut info).as_bool()
            {
                return None;
            }
            let screen = info.rcMonitor;
            let full = rect.left <= screen.left
                && rect.top <= screen.top
                && rect.right >= screen.right
                && rect.bottom >= screen.bottom;
            full.then_some((monitor, screen))
        }
    }

    /// Expérimental : s'appuie sur le type de média annoncé par l'application.
    fn music_playing() -> windows::core::Result<bool> {
        let session = Sessions::RequestAsync()?.get()?.GetCurrentSession()?;
        let playback = session.GetPlaybackInfo()?;
        Ok(playback.PlaybackStatus()? == Status::Playing
            && playback.PlaybackType()?.Value()? == MediaPlaybackType::Music)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn of(path: &str) -> Category {
        classify(path, &["MonJeu.exe".into()])
    }

    #[test]
    fn reconnait_les_categories() {
        assert_eq!(of(r"C:\Apps\Microsoft VS Code\Code.exe"), Category::Code);
        assert_eq!(
            of(r"C:\Program Files\Blender\blender.exe"),
            Category::Creative
        );
        assert_eq!(
            of(r"D:\SteamLibrary\steamapps\common\Hades\Hades.exe"),
            Category::Game
        );
        assert_eq!(of(r"C:\Jeux\monjeu.exe"), Category::Game);
        assert_eq!(
            of(r"C:\Program Files\Mozilla Firefox\firefox.exe"),
            Category::Other
        );
    }

    #[test]
    fn le_client_riot_n_est_pas_un_jeu() {
        assert_eq!(
            of(r"C:\Riot Games\Riot Client\Riot Client.exe"),
            Category::Other
        );
    }

    #[test]
    fn distingue_les_lanceurs_et_les_outils_des_jeux() {
        assert_eq!(
            of(r"C:\Program Files\Epic Games\Launcher\EpicGamesLauncher.exe"),
            Category::Other
        );
        assert_eq!(
            of(r"C:\Steam\steamapps\common\Aseprite\Aseprite.exe"),
            Category::Creative
        );
        assert_eq!(
            of(r"C:\Program Files (x86)\Steam\steam.exe"),
            Category::Other
        );
    }
}
