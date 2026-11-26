//! Guide : builds recommandés (PvP / PvE / PEX) et leur analyse.
//!
//! Les builds viennent de wowforever.gg et les taux de choix de wowforevertalent.com
//! (voir scripts/import-guides.mjs). L'analyse est calculée ici : talents clés et leurs gains,
//! écarts avec le build Raid de la même spécialisation, choix peu courants.

use crate::talents::{find_class, Build, GameClass, MAX_LEVEL, DATA};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::LazyLock;

const HIGHLIGHTS: usize = 6;
const DEEP_ROW: u8 = 5;
const RARE_PICK_RATE: u32 = 20;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Source {
    pub name: String,
    pub url: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Sources {
    pub builds: Source,
    pub popularity: Source,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Popularity {
    /// Nombre de builds complets analysés par la communauté.
    pub builds: u32,
    /// Répartition des points entre les trois arbres, en %.
    pub spec: Vec<u32>,
    /// Pourcentage de builds qui prennent chaque talent, par arbre.
    pub pick_rates: Vec<Vec<u32>>,
}

#[derive(Debug, Clone, Deserialize)]
struct RawBuild {
    id: String,
    mode: String,
    context: String,
    tree: usize,
    ranks: Vec<Vec<u8>>,
    source: String,
    note: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
struct RawClassGuide {
    popularity: Popularity,
    builds: Vec<RawBuild>,
}

#[derive(Debug, Clone, Deserialize)]
struct RawGuides {
    sources: Sources,
    classes: HashMap<String, RawClassGuide>,
}

/// Un talent choisi, avec ce qu'il apporte au rang investi.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Pick {
    pub tree: usize,
    pub index: usize,
    pub name: String,
    pub icon: String,
    pub rank: u8,
    pub max_rank: u8,
    /// Écart de rangs par rapport au build de référence (positif = ajouté).
    pub delta: i8,
    pub gain: String,
    pub pick_rate: Option<u32>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GuideBuild {
    pub id: String,
    pub mode: String,
    pub context: String,
    pub tree: usize,
    pub spec_name: String,
    pub ranks: Vec<Vec<u8>>,
    pub points: Vec<u32>,
    pub source: String,
    /// Ajustement fait à l'import pour respecter les règles de wowforevertalent.com.
    pub note: Option<String>,
    pub link: String,
    /// Renseigné si le build ne respecte pas les règles de notre arbre.
    pub error: Option<String>,
    pub highlights: Vec<Pick>,
    pub reference: Option<String>,
    pub added: Vec<Pick>,
    pub removed: Vec<Pick>,
    pub rare_picks: Vec<Pick>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ClassGuide {
    pub popularity: Popularity,
    pub builds: Vec<GuideBuild>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Guides {
    pub sources: Sources,
    pub classes: HashMap<String, ClassGuide>,
}

pub static GUIDES: LazyLock<Guides> = LazyLock::new(|| {
    let raw: RawGuides = serde_json::from_str(include_str!("../../src/data/guides.json"))
        .expect("guides.json invalide");
    let classes = raw
        .classes
        .into_iter()
        .map(|(id, guide)| {
            let class = find_class(&DATA, &id).expect("classe du guide inconnue");
            let analysed = analyse_class(class, &guide);
            (id, ClassGuide { popularity: guide.popularity, builds: analysed })
        })
        .collect();
    Guides { sources: raw.sources, classes }
});

fn pick(class: &GameClass, pop: &Popularity, tree: usize, index: usize, rank: u8, delta: i8) -> Pick {
    let talent = &class.trees[tree].talents[index];
    // Pour un talent réduit, on montre ce qu'apportait le rang du build de référence.
    let shown = if delta < 0 { (rank as i8 - delta) as u8 } else { rank };
    Pick {
        tree,
        index,
        name: talent.name.clone(),
        icon: talent.icon.clone(),
        rank,
        max_rank: talent.max_rank,
        delta,
        gain: talent.ranks.get(shown as usize - 1).cloned().unwrap_or_default(),
        pick_rate: pop.pick_rates.get(tree).and_then(|t| t.get(index)).copied(),
    }
}

/// Le build qui sert de point de comparaison : le Raid de la même spécialisation
/// (ou, pour un build Raid, le Donjon).
fn reference_for<'a>(build: &RawBuild, all: &'a [RawBuild]) -> Option<&'a RawBuild> {
    let same_spec = |b: &&RawBuild| b.tree == build.tree && b.id != build.id;
    if build.context.starts_with("Raids") {
        all.iter().filter(same_spec).find(|b| b.context.starts_with("Donjons"))
    } else {
        all.iter().filter(same_spec).find(|b| b.context.starts_with("Raids"))
    }
}

fn analyse_class(class: &GameClass, guide: &RawClassGuide) -> Vec<GuideBuild> {
    let pop = &guide.popularity;
    guide
        .builds
        .iter()
        .map(|raw| {
            let build = Build { class_id: class.id.clone(), level: MAX_LEVEL, ranks: raw.ranks.clone() };
            let chosen = || {
                raw.ranks.iter().enumerate().flat_map(|(t, ranks)| {
                    ranks.iter().enumerate().filter(|(_, &r)| r > 0).map(move |(i, &r)| (t, i, r))
                })
            };

            // Talents clés : les plus profonds de l'arbre, puis les investissements complets.
            let mut highlights: Vec<_> = chosen()
                .filter(|&(t, i, r)| {
                    let talent = &class.trees[t].talents[i];
                    talent.row >= DEEP_ROW || (r == talent.max_rank && talent.max_rank >= 3)
                })
                .collect();
            highlights.sort_by_key(|&(t, i, _)| {
                let talent = &class.trees[t].talents[i];
                (t != raw.tree, std::cmp::Reverse(talent.row))
            });
            highlights.truncate(HIGHLIGHTS);

            let reference = reference_for(raw, &guide.builds);
            let (mut added, mut removed) = (Vec::new(), Vec::new());
            if let Some(reference) = reference {
                for (t, ranks) in raw.ranks.iter().enumerate() {
                    for (i, &r) in ranks.iter().enumerate() {
                        let delta = r as i8 - reference.ranks[t][i] as i8;
                        if delta > 0 {
                            added.push(pick(class, pop, t, i, r, delta));
                        } else if delta < 0 {
                            removed.push(pick(class, pop, t, i, r, delta));
                        }
                    }
                }
            }

            let rare_picks = chosen()
                .filter(|&(t, i, _)| pop.pick_rates[t][i] < RARE_PICK_RATE)
                .map(|(t, i, r)| pick(class, pop, t, i, r, 0))
                .collect();

            GuideBuild {
                id: raw.id.clone(),
                mode: raw.mode.clone(),
                context: raw.context.clone(),
                tree: raw.tree,
                spec_name: class.trees[raw.tree].name.clone(),
                points: raw.ranks.iter().map(|t| t.iter().map(|&r| r as u32).sum()).collect(),
                source: raw.source.clone(),
                note: raw.note.clone(),
                link: build.share_link("fr").unwrap_or_default(),
                error: build.validate().err(),
                highlights: highlights.into_iter().map(|(t, i, r)| pick(class, pop, t, i, r, 0)).collect(),
                reference: reference.map(|r| r.context.clone()),
                added,
                removed,
                rare_picks,
                ranks: raw.ranks.clone(),
            }
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_class_has_pvp_pve_and_leveling_builds() {
        for class in &DATA.classes {
            let guide = &GUIDES.classes[&class.id];
            for mode in ["pvp", "pve", "pex"] {
                assert!(guide.builds.iter().any(|b| b.mode == mode), "{} sans build {mode}", class.id);
            }
        }
    }

    #[test]
    fn every_build_respects_the_rules() {
        let invalid: Vec<String> = GUIDES
            .classes
            .values()
            .flat_map(|c| &c.builds)
            .filter_map(|b| b.error.as_ref().map(|e| format!("{} : {e}", b.id)))
            .collect();
        assert!(invalid.is_empty(), "builds invalides :\n{}", invalid.join("\n"));
    }

    #[test]
    fn every_build_spends_all_points() {
        for build in GUIDES.classes.values().flat_map(|c| &c.builds) {
            assert_eq!(build.points.iter().sum::<u32>(), 51, "{}", build.id);
        }
    }
}

