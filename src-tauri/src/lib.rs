#[cfg(desktop)]
mod activity;
#[cfg(desktop)]
mod desktop;
#[cfg(desktop)]
mod regions;
mod storage;
#[cfg(desktop)]
mod strip;

/// Sur téléphone, l'application n'a que sa sauvegarde : ni fenêtre flottante, ni
/// icône, ni détection d'activité.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(desktop)]
    let builder = builder
        // Deux créatures sur la même sauvegarde s'écraseraient : une seule instance.
        // La relancer fait revenir les créatures cachées.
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
            desktop::quit
        ])
        .setup(|app| Ok(desktop::setup(app)?));
    #[cfg(target_os = "android")]
    let builder = builder.plugin(tauri_plugin_pocket::init());
    #[cfg(mobile)]
    let builder = builder.invoke_handler(tauri::generate_handler![
        storage::load_save,
        storage::write_save,
        storage::backup_save
    ]);
    builder
        .run(tauri::generate_context!())
        .expect("impossible de lancer l'application");
}
