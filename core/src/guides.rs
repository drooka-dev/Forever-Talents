//! Guide : build recommandé par Wowhead Forever pour chaque spécialisation, en PvE, PvP et PEX.
//!
//! scripts/import-guides.mjs fournit, pour chaque emplacement, les builds de la section Wowhead
//! correspondante dans l'ordre de la page. On garde le premier qui respecte les règles du jeu,
//! puis on calcule ce que l'interface affiche : talents clés et écarts avec le build PvE.

use crate::talents::{find_class, Build, GameClass, MAX_LEVEL, DATA};
use serde::{Deserialize, Serialize};
use std::cmp::Reverse;
use std::sync::LazyLock;

const KEY_TALENTS: usize = 3;
const MAX_CHANGES: usize = 3;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Source {
    pub name: String,
    pub url: String,
}

#[derive(Debug, Clone, Deserialize)]
struct Candidate {
    ranks: Vec<Vec<u8>>,
    source: String,
    section: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Slot {
    id: String,
    class_id: String,
    tree: usize,
    mode: String,
    variant: Option<String>,
    candidates: Vec<Candidate>,
}

#[derive(Debug, Clone, Deserialize)]
struct RawGuides {
    source: Source,
    guides: Vec<Slot>,
}

/// Un talent du build ; `delta` est l'écart de rangs avec le build PvE (positif = ajouté).
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct TalentRef {
    pub tree: usize,
    pub index: usize,
    pub rank: u8,
    pub delta: i8,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GuideBuild {
    pub id: String,
    pub class_id: String,
    pub tree: usize,
    pub mode: String,
    pub variant: Option<String>,
    pub ranks: Vec<Vec<u8>>,
    pub points: Vec<u32>,
    pub source: String,
    pub section: Option<String>,
    pub key_talents: Vec<TalentRef>,
    pub reference: Option<String>,
    pub added: Vec<TalentRef>,
    pub removed: Vec<TalentRef>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Guides {
    pub source: Source,
    pub builds: Vec<GuideBuild>,
    /// Emplacements sans aucun build valide (doit rester vide, voir les tests).
    pub missing: Vec<String>,
}

pub static GUIDES: LazyLock<Guides> = LazyLock::new(|| {
    let raw: RawGuides = serde_json::from_str(include_str!("../../src/data/guides.json"))
        .expect("guides.json invalide");
    let mut builds = Vec::new();
    let mut missing = Vec::new();
    for slot in &raw.guides {
        let valid = |c: &&Candidate| {
            let build = Build { class_id: slot.class_id.clone(), level: MAX_LEVEL, ranks: c.ranks.clone() };
            build.validate().is_ok()
        };
        // Certaines pages Wowhead reprennent le build d'une autre spécialisation (ex. un PvP
        // Voleur commun aux trois arbres) : on préfère celui dont l'arbre principal est le bon.
        let valid = slot
            .candidates
            .iter()
            .filter(valid)
            .find(|c| main_tree(&c.ranks) == slot.tree)
            .or_else(|| slot.candidates.iter().find(valid));
        match valid {
            Some(c) => builds.push(GuideBuild {
                id: slot.id.clone(),
                class_id: slot.class_id.clone(),
                tree: slot.tree,
                mode: slot.mode.clone(),
                variant: slot.variant.clone(),
                points: c.ranks.iter().map(|t| t.iter().map(|&r| r as u32).sum()).collect(),
                ranks: c.ranks.clone(),
                source: c.source.clone(),
                section: c.section.clone(),
                key_talents: Vec::new(),
                reference: None,
                added: Vec::new(),
                removed: Vec::new(),
            }),
            None => missing.push(slot.id.clone()),
        }
    }
    analyse(&mut builds);
    Guides { source: raw.source, builds, missing }
});

/// Arbre qui reçoit le plus de points.
fn main_tree(ranks: &[Vec<u8>]) -> usize {
    let points = |t: &Vec<u8>| t.iter().map(|&r| r as u32).sum::<u32>();
    (0..ranks.len()).max_by_key(|&i| (points(&ranks[i]), Reverse(i))).unwrap_or(0)
}

/// Talents classés du plus marquant au moins marquant : ceux de l'arbre principal d'abord,
/// puis les plus profonds.
fn by_depth(class: &GameClass, main_tree: usize, refs: &mut [TalentRef]) {
    refs.sort_by_key(|r| (r.tree != main_tree, Reverse(class.trees[r.tree].talents[r.index].row)));
}

fn analyse(builds: &mut [GuideBuild]) {
    let pve: Vec<GuideBuild> = builds.iter().filter(|b| b.mode == "pve").cloned().collect();
    for build in builds.iter_mut() {
        let class = find_class(&DATA, &build.class_id).expect("classe du guide inconnue");
        let mut key: Vec<TalentRef> = build
            .ranks
            .iter()
            .enumerate()
            .flat_map(|(t, ranks)| {
                ranks.iter().enumerate().filter(|(_, &r)| r > 0).map(move |(i, &r)| TalentRef { tree: t, index: i, rank: r, delta: 0 })
            })
            .collect();
        by_depth(class, build.tree, &mut key);
        key.truncate(KEY_TALENTS);
        build.key_talents = key;

        if build.mode == "pve" {
            continue;
        }
        // Référence : le build PvE de la même spécialisation (en félin pour le druide farouche).
        let same_spec = pve.iter().filter(|p| p.class_id == build.class_id && p.tree == build.tree);
        let Some(reference) = same_spec.clone().find(|p| p.variant.as_deref() != Some("bear")).or(same_spec.clone().next()) else {
            continue;
        };
        let (mut added, mut removed) = (Vec::new(), Vec::new());
        for (t, ranks) in build.ranks.iter().enumerate() {
            for (i, &r) in ranks.iter().enumerate() {
                let delta = r as i8 - reference.ranks[t][i] as i8;
                let change = TalentRef { tree: t, index: i, rank: r, delta };
                if delta > 0 && reference.ranks[t][i] == 0 {
                    added.push(change);
                } else if delta < 0 && r == 0 {
                    removed.push(change);
                }
            }
        }
        by_depth(class, build.tree, &mut added);
        by_depth(class, reference.tree, &mut removed);
        added.truncate(MAX_CHANGES);
        removed.truncate(MAX_CHANGES);
        build.reference = Some(reference.id.clone());
        build.added = added;
        build.removed = removed;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_slot_has_a_valid_build() {
        assert!(GUIDES.missing.is_empty(), "sans build valide : {:?}", GUIDES.missing);
    }

    #[test]
    fn every_spec_has_pve_pvp_and_leveling() {
        for class in &DATA.classes {
            for tree in 0..class.trees.len() {
                for mode in ["pve", "pvp", "pex"] {
                    assert!(
                        GUIDES.builds.iter().any(|b| b.class_id == class.id && b.tree == tree && b.mode == mode),
                        "{} arbre {tree} sans build {mode}",
                        class.id
                    );
                }
            }
        }
    }

    #[test]
    fn feral_pvp_build_is_mostly_feral() {
        let build = GUIDES.builds.iter().find(|b| b.id == "druid-feral-pvp").unwrap();
        assert_eq!(main_tree(&build.ranks), 1);
    }

    #[test]
    fn key_talents_come_from_the_main_tree() {
        for build in &GUIDES.builds {
            assert_eq!(build.key_talents.len(), KEY_TALENTS, "{}", build.id);
            assert_eq!(build.key_talents[0].tree, build.tree, "{}", build.id);
        }
    }
}
