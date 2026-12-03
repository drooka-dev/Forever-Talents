//! Cœur de l'application : règles des arbres, lien de partage et guides.
//! Utilisé tel quel par l'app Tauri, et compilé en WebAssembly pour la version web.

pub mod guides;
pub mod macros;
pub mod talents;

#[cfg(feature = "wasm")]
mod wasm;
