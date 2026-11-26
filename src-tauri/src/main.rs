// Évite d'ouvrir une console en plus de la fenêtre en mode release sous Windows.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    wow_talents_lib::run()
}
