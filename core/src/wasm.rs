//! Fonctions exposées au navigateur. Elles reprennent une à une les commandes Tauri
//! de src-tauri/src/lib.rs pour que le front React appelle la même logique partout.
//! Une règle non respectée remonte comme l'objet `RuleError` sérialisé ({ code, ... }).

use crate::guides::GUIDES;
use crate::macros::{self, MacroSpec};
use crate::talents::{Build, RuleError, DATA};
use serde::{de::DeserializeOwned, Serialize};
use wasm_bindgen::prelude::*;

fn to_js<T: Serialize>(value: &T) -> Result<JsValue, JsValue> {
    value
        .serialize(&serde_wasm_bindgen::Serializer::json_compatible())
        .map_err(|e| JsValue::from_str(&e.to_string()))
}

fn from_js<T: DeserializeOwned>(value: JsValue) -> Result<T, JsValue> {
    serde_wasm_bindgen::from_value(value).map_err(|e| JsValue::from_str(&e.to_string()))
}

fn to_js_result<T: Serialize>(result: Result<T, RuleError>) -> Result<JsValue, JsValue> {
    match result {
        Ok(value) => to_js(&value),
        Err(error) => Err(to_js(&error)?),
    }
}

#[wasm_bindgen(js_name = getData)]
pub fn get_data() -> Result<JsValue, JsValue> {
    to_js(&*DATA)
}

#[wasm_bindgen(js_name = getGuides)]
pub fn get_guides() -> Result<JsValue, JsValue> {
    to_js(&*GUIDES)
}

#[wasm_bindgen(js_name = emptyBuild)]
pub fn empty_build(class_id: &str, level: u8) -> Result<JsValue, JsValue> {
    to_js_result(Build::empty(class_id, level))
}

#[wasm_bindgen(js_name = changeRank)]
pub fn change_rank(build: JsValue, tree: usize, talent: usize, delta: i8) -> Result<JsValue, JsValue> {
    let build: Build = from_js(build)?;
    to_js_result(build.change_rank(tree, talent, delta))
}

#[wasm_bindgen(js_name = shareLink)]
pub fn share_link(build: JsValue, lang: &str) -> Result<JsValue, JsValue> {
    let build: Build = from_js(build)?;
    to_js_result(build.share_link(lang))
}

#[wasm_bindgen(js_name = importLink)]
pub fn import_link(link: &str) -> Result<JsValue, JsValue> {
    to_js_result(Build::from_link(link))
}

#[wasm_bindgen(js_name = getSpells)]
pub fn get_spells(class_id: &str) -> Result<JsValue, JsValue> {
    to_js(&macros::spells_for(class_id))
}

#[wasm_bindgen(js_name = buildMacro)]
pub fn build_macro(spec: JsValue, lang: &str) -> Result<JsValue, JsValue> {
    let spec: MacroSpec = from_js(spec)?;
    to_js(&macros::build(&spec, lang))
}
