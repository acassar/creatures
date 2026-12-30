mod activity;
mod desktop;
mod regions;
mod storage;
mod strip;

pub fn run() {
    tauri::Builder::default()
        // Deux créatures sur la même sauvegarde s'écraseraient : une seule instance.
        // La relancer fait revenir les créatures cachées ou envoyées ailleurs.
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            let _ = tauri::Emitter::emit(app, "tray", "show");
        }))
        // Vérification et installation sont demandées par l'interface.
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(desktop::HitRegions::default())
        .invoke_handler(tauri::generate_handler![
            activity::activity,
            storage::load_save,
            storage::write_save,
            storage::backup_save,
            desktop::set_hit_regions,
            desktop::quit,
            desktop::open_guide,
            desktop::set_tray_labels
        ])
        .setup(|app| Ok(desktop::setup(app)?))
        .run(tauri::generate_context!())
        .expect("impossible de lancer l'application");
}
