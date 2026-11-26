//! Règles des arbres de talents et format du lien de partage wowforevertalent.com.
//!
//! Format du lien :
//! `https://wowforevertalent.com/{langue}/{classe}/#b=1~{version}~{classe}~{niveau}~{arbre1}-{arbre2}-{arbre3}`
//! où chaque arbre est une suite de chiffres (un rang par talent, dans l'ordre ligne puis colonne).

use serde::{Deserialize, Serialize};
use std::sync::LazyLock;

const SITE: &str = "https://wowforevertalent.com";
const LINK_FORMAT: &str = "1";
pub const MAX_LEVEL: u8 = 60;
const FIRST_TALENT_LEVEL: u8 = 10;
const POINTS_PER_ROW: u32 = 5;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Talent {
    pub id: String,
    pub name: String,
    pub row: u8,
    pub col: u8,
    pub max_rank: u8,
    pub icon: String,
    pub prerequisite: Option<String>,
    pub cost: Option<String>,
    pub ranks: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Tree {
    pub id: String,
    pub name: String,
    pub icon: String,
    pub background: u32,
    pub talents: Vec<Talent>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GameClass {
    pub id: String,
    pub name: String,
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

/// Données extraites de wowforevertalent.com, embarquées dans le binaire à la compilation.
pub static DATA: LazyLock<TalentData> = LazyLock::new(|| {
    serde_json::from_str(include_str!("../../src/data/talents.json"))
        .expect("talents.json invalide")
});

pub fn available_points(level: u8) -> u32 {
    level.saturating_sub(FIRST_TALENT_LEVEL - 1) as u32
}

pub fn find_class<'a>(data: &'a TalentData, class_id: &str) -> Result<&'a GameClass, String> {
    data.classes
        .iter()
        .find(|c| c.id == class_id)
        .ok_or_else(|| format!("Classe inconnue : {class_id}"))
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

fn rank_of(tree: &Tree, ranks: &[u8], talent_id: &str) -> Option<(u8, u8)> {
    tree.talents
        .iter()
        .position(|t| t.id == talent_id)
        .map(|i| (ranks[i], tree.talents[i].max_rank))
}

impl Build {
    pub fn empty(class_id: &str, level: u8) -> Result<Self, String> {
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

    /// Vérifie qu'un build respecte toutes les règles (utilisé à l'import d'un lien).
    pub fn validate(&self) -> Result<(), String> {
        let class = find_class(&DATA, &self.class_id)?;
        if !(FIRST_TALENT_LEVEL..=MAX_LEVEL).contains(&self.level) {
            return Err(format!("Niveau invalide : {}", self.level));
        }
        if self.ranks.len() != class.trees.len() {
            return Err("Nombre d'arbres incorrect".into());
        }
        if self.spent() > available_points(self.level) {
            return Err("Trop de points pour ce niveau".into());
        }
        for (tree, ranks) in class.trees.iter().zip(&self.ranks) {
            if ranks.len() != tree.talents.len() {
                return Err(format!("Nombre de talents incorrect dans {}", tree.name));
            }
            for (talent, &rank) in tree.talents.iter().zip(ranks) {
                if rank > talent.max_rank {
                    return Err(format!("{} dépasse son rang maximum", talent.name));
                }
                if rank == 0 {
                    continue;
                }
                if points_above(tree, ranks, talent.row) < required_for_row(talent.row) {
                    return Err(format!("{} : pas assez de points dans l'arbre", talent.name));
                }
                if let Some(pre) = &talent.prerequisite {
                    if let Some((r, max)) = rank_of(tree, ranks, pre) {
                        if r < max {
                            return Err(format!("{} : prérequis incomplet", talent.name));
                        }
                    }
                }
            }
        }
        Ok(())
    }

    /// Ajoute (`delta` > 0) ou retire (`delta` < 0) un rang, en respectant les règles du jeu.
    pub fn change_rank(&self, tree_index: usize, talent_index: usize, delta: i8) -> Result<Self, String> {
        let class = find_class(&DATA, &self.class_id)?;
        let tree = class.trees.get(tree_index).ok_or("Arbre inconnu")?;
        let talent = tree.talents.get(talent_index).ok_or("Talent inconnu")?;
        let ranks = &self.ranks[tree_index];
        let current = ranks[talent_index];

        let mut next = self.clone();
        if delta > 0 {
            if current >= talent.max_rank {
                return Err("Rang maximum atteint".into());
            }
            if self.spent() >= available_points(self.level) {
                return Err("Plus aucun point disponible".into());
            }
            let required = required_for_row(talent.row);
            if points_above(tree, ranks, talent.row) < required {
                return Err(format!("Nécessite {required} points dans {}", tree.name));
            }
            if let Some(pre) = &talent.prerequisite {
                if let Some((r, max)) = rank_of(tree, ranks, pre) {
                    if r < max {
                        let name = &tree.talents.iter().find(|t| &t.id == pre).unwrap().name;
                        return Err(format!("Nécessite {max} points dans {name}"));
                    }
                }
            }
            next.ranks[tree_index][talent_index] += 1;
        } else {
            if current == 0 {
                return Err("Aucun point à retirer".into());
            }
            let dependent = tree
                .talents
                .iter()
                .zip(ranks)
                .find(|(t, &r)| r > 0 && t.prerequisite.as_deref() == Some(talent.id.as_str()));
            if let Some((t, _)) = dependent {
                return Err(format!("{} dépend de ce talent", t.name));
            }
            next.ranks[tree_index][talent_index] -= 1;
            // Retirer un point ne doit pas priver une ligne plus basse de son seuil.
            let after = &next.ranks[tree_index];
            let broken = tree.talents.iter().zip(after).any(|(t, &r)| {
                r > 0 && points_above(tree, after, t.row) < required_for_row(t.row)
            });
            if broken {
                return Err("Des talents plus bas dépendent de ces points".into());
            }
        }
        Ok(next)
    }

    pub fn share_link(&self, lang: &str) -> Result<String, String> {
        find_class(&DATA, &self.class_id)?;
        let trees: Vec<String> = self
            .ranks
            .iter()
            .map(|t| t.iter().map(|r| r.to_string()).collect())
            .collect();
        Ok(format!(
            "{SITE}/{lang}/{class}/#b={LINK_FORMAT}~{version}~{class}~{level}~{trees}",
            class = self.class_id,
            version = DATA.version,
            level = self.level,
            trees = trees.join("-"),
        ))
    }

    /// Relit un lien de partage (ou seulement sa partie `b=...`).
    pub fn from_link(link: &str) -> Result<Self, String> {
        let payload = link
            .rsplit_once("b=")
            .map(|(_, p)| p)
            .ok_or("Lien sans build (#b=...)")?
            .trim();
        let parts: Vec<&str> = payload.split('~').collect();
        let [format, _version, class_id, level, trees] = parts.as_slice() else {
            return Err("Format de lien non reconnu".into());
        };
        if *format != LINK_FORMAT {
            return Err(format!("Version de lien non gérée : {format}"));
        }
        let level: u8 = level.parse().map_err(|_| "Niveau illisible")?;
        let ranks = trees
            .split('-')
            .map(|t| {
                t.chars()
                    .map(|c| c.to_digit(10).map(|d| d as u8).ok_or("Rang illisible"))
                    .collect::<Result<Vec<u8>, _>>()
            })
            .collect::<Result<Vec<_>, _>>()?;
        let build = Self { class_id: class_id.to_string(), level, ranks };
        build.validate()?;
        Ok(build)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const EXAMPLE: &str = "https://wowforevertalent.com/fr/hunter/#b=1~beta-20261105-c929bf89~hunter~60~5000000000000000-0050050010000000-500230230250222151";

    #[test]
    fn talents_are_in_row_then_column_order() {
        for class in &DATA.classes {
            for tree in &class.trees {
                let keys: Vec<_> = tree.talents.iter().map(|t| (t.row, t.col)).collect();
                let mut sorted = keys.clone();
                sorted.sort();
                assert_eq!(keys, sorted, "{} / {}", class.id, tree.name);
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
    fn cannot_skip_rows() {
        let build = Build::empty("hunter", 60).unwrap();
        // Le dernier talent de l'arbre est en ligne 7 : il faut 30 points avant.
        let last = DATA.classes.iter().find(|c| c.id == "hunter").unwrap().trees[0].talents.len() - 1;
        assert!(build.change_rank(0, last, 1).is_err());
        assert!(build.change_rank(0, 0, 1).is_ok());
    }

    #[test]
    fn cannot_remove_points_needed_below() {
        let build = Build::from_link(EXAMPLE).unwrap();
        // Survie : retirer le premier talent (5/5) casserait les seuils des lignes suivantes.
        assert!(build.change_rank(2, 0, -1).is_err());
    }

    #[test]
    fn respects_level_budget() {
        let mut build = Build::empty("mage", 10).unwrap();
        build = build.change_rank(0, 0, 1).unwrap();
        assert!(build.change_rank(0, 0, 1).is_err());
    }
}
