// Les commandes sont écrites en Kotlin : cette liste en donne les autorisations.
const COMMANDS: &[&str] = &["widget", "pin", "launch", "permit", "steps", "alerts"];

fn main() {
    tauri_plugin::Builder::new(COMMANDS)
        .android_path("android")
        .build();
}
