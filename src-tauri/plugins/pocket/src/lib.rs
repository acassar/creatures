//! Ce que seul le téléphone sait faire : le code est dans `android/`.

use tauri::{
    plugin::{Builder, TauriPlugin},
    Runtime,
};

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("pocket")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _api.register_android_plugin("fr.cassar.pocket", "PocketPlugin")?;
            Ok(())
        })
        .build()
}
