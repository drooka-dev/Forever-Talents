//! Règles des arbres de talents et format du lien de partage wowforevertalent.com.
//!
//! Format du lien :
//! `https://wowforevertalent.com/{langue/}{classe}/#b=1~{version}~{classe}~{niveau}~{arbre1}-{arbre2}-{arbre3}`
//! où chaque arbre est une suite de chiffres (un rang par talent, dans l'ordre ligne puis colonne).
//! Le site est en anglais à la racine et en français sous `/fr/`.

use serde::{Deserialize, Serialize};
use std::sync::LazyLock;

const SITE: &str = "https://wowforevertalent.com";
const LINK_FORMAT: &str = "1";
pub const MAX_LEVEL: u8 = 60;
const FIRST_TALENT_LEVEL: u8 = 10;
const POINTS_PER_ROW: u32 = 5;

/// Un texte dans chacune des langues de l'interface.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Localized<T> {
    pub fr: T,
    pub en: T,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Talent {
    pub id: String,
    pub name: Localized<String>,
    pub row: u8,
    pub col: u8,
    pub max_rank: u8,
    pub icon: String,
    pub prerequisite: Option<String>,
    pub cost: Option<Localized<String>>,
    pub ranks: Localized<Vec<String>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Tree {
    pub id: String,
    pub name: Localized<String>,
    pub icon: String,
    pub background: u32,
    pub talents: Vec<Talent>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GameClass {
    pub id: String,
    pub name: Localized<String>,
    pub icon: String,
    pub trees: Vec<Tree>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TalentData {
    pub version: String,
    pub classes: Vec<GameClass>,
}

/// Un build : les rangs investis, un tableau par arbre, dans l'ordre des talents de l'arbre.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Build {
    pub class_id: String,
    pub level: u8,
    pub ranks: Vec<Vec<u8>>,
}

/// Pourquoi une action est refusée. L'interface traduit chaque code dans la langue choisie,
/// en retrouvant les noms d'arbre et de talent grâce aux index.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "code", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum RuleError {
    UnknownClass { class_id: String },
    InvalidLevel { level: u8 },
    InvalidBuild,
    TooManyPoints,
    MaxRank,
    NoPointsLeft,
    RowLocked { tree: usize, required: u32 },
    Prerequisite { tree: usize, talent: usize, points: u8 },
    NothingToRemove,
    Dependent { tree: usize, talent: usize },
    NeededBelow,
    InvalidLink,
}

/// Données de wowforevertalent.com et Wowhead (scripts/import-talents.mjs), embarquées à la compilation.
pub static DATA: LazyLock<TalentData> = LazyLock::new(|| {
    serde_json::from_str(include_str!("../../src/data/talents.json"))
        .expect("talents.json invalide")
});

pub fn available_points(level: u8) -> u32 {
    level.saturating_sub(FIRST_TALENT_LEVEL - 1) as u32
}

pub fn find_class<'a>(data: &'a TalentData, class_id: &str) -> Result<&'a GameClass, RuleError> {
    data.classes
        .iter()
        .find(|c| c.id == class_id)
        .ok_or_else(|| RuleError::UnknownClass { class_id: class_id.to_string() })
}

/// Points investis dans un arbre sur les lignes strictement au-dessus de `row`.
fn points_above(tree: &Tree, ranks: &[u8], row: u8) -> u32 {
    tree.talents
        .iter()
        .zip(ranks)
        .filter(|(t, _)| t.row < row)
        .map(|(_, &r)| r as u32)
        .sum()
}

fn required_for_row(row: u8) -> u32 {
    (row as u32 - 1) * POINTS_PER_ROW
}

/// Index du prérequis d'un talent, s'il n'est pas au rang maximum.
fn missing_prerequisite(tree: &Tree, ranks: &[u8], talent: &Talent) -> Option<usize> {
    let pre = talent.prerequisite.as_deref()?;
    let i = tree.talents.iter().position(|t| t.id == pre)?;
    (ranks[i] < tree.talents[i].max_rank).then_some(i)
}

impl Build {
    pub fn empty(class_id: &str, level: u8) -> Result<Self, RuleError> {
        let class = find_class(&DATA, class_id)?;
        Ok(Self {
            class_id: class.id.clone(),
            level,
            ranks: class.trees.iter().map(|t| vec![0; t.talents.len()]).collect(),
        })
    }

    pub fn spent(&self) -> u32 {
        self.ranks.iter().flatten().map(|&r| r as u32).sum()
    }

    /// Vérifie qu'un build respecte toutes les règles (import d'un lien, builds des guides).
    pub fn validate(&self) -> Result<(), RuleError> {
        let class = find_class(&DATA, &self.class_id)?;
        if !(FIRST_TALENT_LEVEL..=MAX_LEVEL).contains(&self.level) {
            return Err(RuleError::InvalidLevel { level: self.level });
        }
        if self.ranks.len() != class.trees.len()
            || class.trees.iter().zip(&self.ranks).any(|(t, r)| r.len() != t.talents.len())
        {
            return Err(RuleError::InvalidBuild);
        }
        if self.spent() > available_points(self.level) {
            return Err(RuleError::TooManyPoints);
        }
        for (tree_index, (tree, ranks)) in class.trees.iter().zip(&self.ranks).enumerate() {
            for (talent, &rank) in tree.talents.iter().zip(ranks) {
                if rank > talent.max_rank {
                    return Err(RuleError::MaxRank);
                }
                if rank == 0 {
                    continue;
                }
                let required = required_for_row(talent.row);
                if points_above(tree, ranks, talent.row) < required {
                    return Err(RuleError::RowLocked { tree: tree_index, required });
                }
                if let Some(pre) = missing_prerequisite(tree, ranks, talent) {
                    let points = tree.talents[pre].max_rank;
                    return Err(RuleError::Prerequisite { tree: tree_index, talent: pre, points });
                }
            }
        }
        Ok(())
    }

    /// Ajoute (`delta` > 0) ou retire (`delta` < 0) un rang, en respectant les règles du jeu.
    pub fn change_rank(&self, tree_index: usize, talent_index: usize, delta: i8) -> Result<Self, RuleError> {
        let class = find_class(&DATA, &self.class_id)?;
        let tree = class.trees.get(tree_index).ok_or(RuleError::InvalidBuild)?;
        let talent = tree.talents.get(talent_index).ok_or(RuleError::InvalidBuild)?;
        let ranks = &self.ranks[tree_index];
        let current = ranks[talent_index];

        let mut next = self.clone();
        if delta > 0 {
            if current >= talent.max_rank {
                return Err(RuleError::MaxRank);
            }
            if self.spent() >= available_points(self.level) {
                return Err(RuleError::NoPointsLeft);
            }
            let required = required_for_row(talent.row);
            if points_above(tree, ranks, talent.row) < required {
                return Err(RuleError::RowLocked { tree: tree_index, required });
            }
            if let Some(pre) = missing_prerequisite(tree, ranks, talent) {
                let points = tree.talents[pre].max_rank;
                return Err(RuleError::Prerequisite { tree: tree_index, talent: pre, points });
            }
            next.ranks[tree_index][talent_index] += 1;
        } else {
            if current == 0 {
                return Err(RuleError::NothingToRemove);
            }
            let dependent = tree
                .talents
                .iter()
                .zip(ranks)
                .position(|(t, &r)| r > 0 && t.prerequisite.as_deref() == Some(talent.id.as_str()));
            if let Some(i) = dependent {
                return Err(RuleError::Dependent { tree: tree_index, talent: i });
            }
            next.ranks[tree_index][talent_index] -= 1;
            // Retirer un point ne doit pas priver une ligne plus basse de son seuil.
            let after = &next.ranks[tree_index];
            let broken = tree.talents.iter().zip(after).any(|(t, &r)| {
                r > 0 && points_above(tree, after, t.row) < required_for_row(t.row)
            });
            if broken {
                return Err(RuleError::NeededBelow);
            }
        }
        Ok(next)
    }

    pub fn share_link(&self, lang: &str) -> Result<String, RuleError> {
        find_class(&DATA, &self.class_id)?;
        let trees: Vec<String> = self
            .ranks
            .iter()
            .map(|t| t.iter().map(|r| r.to_string()).collect())
            .collect();
        let prefix = if lang == "en" { String::new() } else { format!("{lang}/") };
        Ok(format!(
            "{SITE}/{prefix}{class}/#b={LINK_FORMAT}~{version}~{class}~{level}~{trees}",
            class = self.class_id,
            version = DATA.version,
            level = self.level,
            trees = trees.join("-"),
        ))
    }

    /// Relit un lien de partage (ou seulement sa partie `b=...`).
    pub fn from_link(link: &str) -> Result<Self, RuleError> {
        let payload = link.rsplit_once("b=").map(|(_, p)| p).ok_or(RuleError::InvalidLink)?.trim();
        let parts: Vec<&str> = payload.split('~').collect();
        let [format, _version, class_id, level, trees] = parts.as_slice() else {
            return Err(RuleError::InvalidLink);
        };
        if *format != LINK_FORMAT {
            return Err(RuleError::InvalidLink);
        }
        let level: u8 = level.parse().map_err(|_| RuleError::InvalidLink)?;
        let ranks = trees
            .split('-')
            .map(|t| t.chars().map(|c| c.to_digit(10).map(|d| d as u8)).collect::<Option<Vec<u8>>>())
            .collect::<Option<Vec<_>>>()
            .ok_or(RuleError::InvalidLink)?;
        let build = Self { class_id: class_id.to_string(), level, ranks };
        build.validate()?;
        Ok(build)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    // Build Survie du guide Wowhead, au format actuel du site.
    const EXAMPLE: &str = "https://wowforevertalent.com/fr/hunter/#b=1~beta-20261125-388d9054~hunter~60~5000000000000000-0050050010000000-500230230250222151";

    #[test]
    fn talents_are_in_row_then_column_order() {
        for class in &DATA.classes {
            for tree in &class.trees {
                let keys: Vec<_> = tree.talents.iter().map(|t| (t.row, t.col)).collect();
                let mut sorted = keys.clone();
                sorted.sort();
                assert_eq!(keys, sorted, "{} / {}", class.id, tree.name.en);
            }
        }
    }

    #[test]
    fn example_link_round_trips() {
        let build = Build::from_link(EXAMPLE).unwrap();
        assert_eq!(build.class_id, "hunter");
        assert_eq!(build.spent(), 51);
        assert_eq!(build.share_link("fr").unwrap(), EXAMPLE);
    }

    #[test]
    fn english_link_has_no_language_prefix() {
        let build = Build::from_link(EXAMPLE).unwrap();
        assert!(build.share_link("en").unwrap().starts_with("https://wowforevertalent.com/hunter/#b="));
    }

    #[test]
    fn cannot_skip_rows() {
        let build = Build::empty("hunter", 60).unwrap();
        // Le dernier talent de l'arbre est en ligne 7 : il faut 30 points avant.
        let last = DATA.classes.iter().find(|c| c.id == "hunter").unwrap().trees[0].talents.len() - 1;
        assert_eq!(build.change_rank(0, last, 1), Err(RuleError::RowLocked { tree: 0, required: 30 }));
        assert!(build.change_rank(0, 0, 1).is_ok());
    }

    #[test]
    fn cannot_remove_points_needed_below() {
        let build = Build::from_link(EXAMPLE).unwrap();
        // Survie : retirer le premier talent (5/5) casserait les seuils des lignes suivantes.
        assert_eq!(build.change_rank(2, 0, -1), Err(RuleError::NeededBelow));
    }

    #[test]
    fn respects_level_budget() {
        let mut build = Build::empty("mage", 10).unwrap();
        build = build.change_rank(0, 0, 1).unwrap();
        assert_eq!(build.change_rank(0, 0, 1), Err(RuleError::NoPointsLeft));
    }

    #[test]
    fn errors_serialize_with_a_code() {
        let json = serde_json::to_string(&RuleError::RowLocked { tree: 1, required: 10 }).unwrap();
        assert_eq!(json, r#"{"code":"rowLocked","tree":1,"required":10}"#);
    }
}
