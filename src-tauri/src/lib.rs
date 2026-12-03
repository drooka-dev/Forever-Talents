use forever_core::guides::{Guides, GUIDES};
use forever_core::macros::{self, MacroOutput, MacroSpec, Spell};
use forever_core::talents::{Build, RuleError, TalentData, DATA};

// Commandes exposées au front React via `invoke(...)`.

#[tauri::command]
fn get_data() -> &'static TalentData {
    &DATA
}

#[tauri::command]
fn get_guides() -> &'static Guides {
    &GUIDES
}

#[tauri::command]
fn empty_build(class_id: String, level: u8) -> Result<Build, RuleError> {
    Build::empty(&class_id, level)
}

#[tauri::command]
fn change_rank(build: Build, tree: usize, talent: usize, delta: i8) -> Result<Build, RuleError> {
    build.change_rank(tree, talent, delta)
}

#[tauri::command]
fn share_link(build: Build, lang: String) -> Result<String, RuleError> {
    build.share_link(&lang)
}

#[tauri::command]
fn import_link(link: String) -> Result<Build, RuleError> {
    Build::from_link(&link)
}

#[tauri::command]
fn get_spells(class_id: String) -> Vec<Spell> {
    macros::spells_for(&class_id)
}

#[tauri::command]
fn build_macro(spec: MacroSpec, lang: String) -> MacroOutput {
    macros::build(&spec, &lang)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            get_data,
            get_guides,
            empty_build,
            change_rank,
            share_link,
            import_link,
            get_spells,
            build_macro
        ])
        .run(tauri::generate_context!())
        .expect("erreur au lancement de l'application");
}
