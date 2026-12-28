use std::{fs, io::ErrorKind, path::PathBuf};

use tauri::{AppHandle, Manager};

fn save_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("save.json"))
}

#[tauri::command]
pub fn load_save(app: AppHandle) -> Result<Option<String>, String> {
    match fs::read_to_string(save_path(&app)?) {
        Ok(json) => Ok(Some(json)),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

/// Écrit à côté puis renomme : une coupure ne laisse pas de fichier à moitié écrit.
#[tauri::command]
pub fn write_save(app: AppHandle, json: String) -> Result<(), String> {
    let path = save_path(&app)?;
    let tmp = path.with_extension("tmp");
    fs::write(&tmp, json).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &path).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn backup_save(app: AppHandle) -> Result<(), String> {
    let path = save_path(&app)?;
    fs::copy(&path, path.with_extension("bak"))
        .map(drop)
        .map_err(|e| e.to_string())
}
