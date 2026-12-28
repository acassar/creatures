use std::{
    fs::{self, File},
    io::{ErrorKind, Write},
    path::PathBuf,
    time::{SystemTime, UNIX_EPOCH},
};

use tauri::{AppHandle, Manager};

fn save_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("save.json"))
}

#[tauri::command]
pub fn load_save(app: AppHandle) -> Result<Option<String>, String> {
    match fs::read(save_path(&app)?) {
        // Un contenu abîmé est rendu tel quel : l'interface le met de côté.
        Ok(bytes) => Ok(Some(String::from_utf8_lossy(&bytes).into_owned())),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

/// Écrit à côté, force sur le disque puis renomme : une coupure ne laisse pas de
/// fichier à moitié écrit.
#[tauri::command]
pub fn write_save(app: AppHandle, json: String) -> Result<(), String> {
    let path = save_path(&app)?;
    let tmp = path.with_extension("tmp");
    let mut file = File::create(&tmp).map_err(|e| e.to_string())?;
    file.write_all(json.as_bytes()).map_err(|e| e.to_string())?;
    file.sync_all().map_err(|e| e.to_string())?;
    drop(file);
    fs::rename(&tmp, &path).map_err(|e| e.to_string())
}

/// Chaque mise de côté a son nom : la précédente n'est pas écrasée.
#[tauri::command]
pub fn backup_save(app: AppHandle) -> Result<(), String> {
    let path = save_path(&app)?;
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_secs());
    fs::copy(&path, path.with_extension(format!("{stamp}.bak")))
        .map(drop)
        .map_err(|e| e.to_string())
}
