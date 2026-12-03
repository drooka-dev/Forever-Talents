//! Générateur de macros : transforme les choix de l'interface (sorts, cibles, touches de
//! modification…) en texte de macro, dans la langue du client de jeu.
//!
//! Le client français n'accepte que les noms de sorts français ; les commandes (`/cast`) et
//! les conditions (`[@mouseover]`) restent en anglais dans toutes les langues.

use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::LazyLock;

/// Limite de longueur d'une macro dans le jeu.
pub const MAX_LENGTH: usize = 255;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Spell {
    pub en: String,
    pub fr: String,
    pub icon: String,
}

/// Sorts lançables de chaque classe (scripts/build-macros.mjs), embarqués à la compilation.
pub static SPELLS: LazyLock<HashMap<String, Vec<Spell>>> = LazyLock::new(|| {
    serde_json::from_str(include_str!("../../src/data/spells.json")).expect("spells.json invalide")
});

/// Sur qui lancer le sort. Chaque choix devient une suite de conditions essayées dans l'ordre.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Target {
    /// La cible actuelle.
    #[default]
    Current,
    /// L'ennemi survolé par la souris, sinon la cible actuelle.
    MouseoverEnemy,
    /// L'allié survolé, sinon la cible si elle est amie, sinon soi-même.
    MouseoverAlly,
    /// Toujours soi-même.
    Player,
    /// Sort de zone posé directement sous le curseur.
    Cursor,
    /// La cible de votre cible (pratique pour un soigneur qui cible le boss).
    TargetOfTarget,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Modifier {
    Shift,
    Ctrl,
    Alt,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Combat {
    /// Seulement en combat.
    In,
    /// Seulement hors combat.
    Out,
}

/// Un sort de la macro et ses conditions.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct SpellSlot {
    /// Nom anglais du sort, tel que dans `SPELLS`.
    pub spell: String,
    pub target: Target,
    pub modifier: Option<Modifier>,
    pub combat: Option<Combat>,
    /// Préfixe `!` : ne pas désactiver un sort déjà actif (Tir automatique, Camouflage…).
    pub keep_active: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Mode {
    /// Un seul `/cast` : le premier sort dont les conditions sont remplies part.
    #[default]
    Priority,
    /// Un `/cast` par ligne : le jeu tente chaque sort à la suite à chaque appui.
    EachLine,
    /// `/castsequence` : un sort de plus à chaque appui.
    Sequence,
}

/// Quand une séquence repart du premier sort.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct SequenceReset {
    pub target: bool,
    pub combat: bool,
    pub seconds: Option<u32>,
    /// Après le dernier sort, ne plus rien lancer jusqu'à la remise à zéro (`, null`).
    pub stop_at_end: bool,
}

/// Lignes ajoutées autour des sorts.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Extras {
    pub dismount: bool,
    pub cancel_form: bool,
    pub stop_casting: bool,
    /// Vise l'ennemi le plus proche si la cible est morte ou amie.
    pub auto_target: bool,
    pub start_attack: bool,
    pub pet_attack: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Tooltip {
    /// `#showtooltip` : le jeu affiche le sort qui partirait.
    #[default]
    Auto,
    /// `#showtooltip <premier sort>` : icône fixe.
    FirstSpell,
    None,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct MacroSpec {
    pub class_id: String,
    pub mode: Mode,
    pub tooltip: Tooltip,
    pub reset: SequenceReset,
    pub extras: Extras,
    pub spells: Vec<SpellSlot>,
}

/// Point d'attention sur la macro générée ; l'interface le traduit.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "code", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum MacroIssue {
    /// Plus de 255 caractères : le jeu refusera de l'enregistrer.
    TooLong { length: usize },
    /// Sort introuvable pour cette classe.
    UnknownSpell { spell: String },
    /// En mode priorité, un sort sans condition masque tous ceux qui le suivent.
    Unreachable { spell: String },
    /// Une séquence a besoin d'au moins deux sorts.
    ShortSequence,
}

#[derive(Debug, Clone, Serialize)]
pub struct MacroOutput {
    pub text: String,
    pub length: usize,
    pub issues: Vec<MacroIssue>,
}

impl Target {
    /// Groupes de conditions, essayés dans l'ordre (`[a][b][c]`). Un groupe vide signifie
    /// « la cible actuelle, sans condition ».
    fn clauses(self) -> Vec<Vec<&'static str>> {
        match self {
            Target::Current => vec![vec![]],
            Target::MouseoverEnemy => vec![vec!["@mouseover", "harm", "nodead"], vec![]],
            Target::MouseoverAlly => vec![vec!["@mouseover", "help", "nodead"], vec!["help", "nodead"], vec!["@player"]],
            Target::Player => vec![vec!["@player"]],
            Target::Cursor => vec![vec!["@cursor"]],
            Target::TargetOfTarget => vec![vec!["@targettarget", "nodead"]],
        }
    }
}

impl SpellSlot {
    /// Conditions communes à tous les groupes de cible.
    fn extra_conditions(&self) -> Vec<&'static str> {
        let mut out = Vec::new();
        match self.modifier {
            Some(Modifier::Shift) => out.push("mod:shift"),
            Some(Modifier::Ctrl) => out.push("mod:ctrl"),
            Some(Modifier::Alt) => out.push("mod:alt"),
            None => {}
        }
        match self.combat {
            Some(Combat::In) => out.push("combat"),
            Some(Combat::Out) => out.push("nocombat"),
            None => {}
        }
        out
    }

    /// `[cond…][cond…]` pour ce sort, ou une chaîne vide s'il n'y a aucune condition.
    fn conditions(&self) -> String {
        let extra = self.extra_conditions();
        let clauses: Vec<Vec<&str>> = self
            .target
            .clauses()
            .into_iter()
            .map(|mut c| {
                c.extend(&extra);
                c
            })
            .collect();
        if clauses.len() == 1 && clauses[0].is_empty() {
            return String::new();
        }
        clauses.iter().map(|c| format!("[{}]", c.join(","))).collect()
    }

    fn is_unconditional(&self) -> bool {
        self.conditions().is_empty()
    }
}

fn spell_name(class_id: &str, english: &str, lang: &str) -> Option<String> {
    let spell = SPELLS.get(class_id)?.iter().find(|s| s.en == english)?;
    Some(if lang == "fr" { spell.fr.clone() } else { spell.en.clone() })
}

pub fn build(spec: &MacroSpec, lang: &str) -> MacroOutput {
    let mut issues = Vec::new();
    let names: Vec<String> = spec
        .spells
        .iter()
        .map(|slot| {
            spell_name(&spec.class_id, &slot.spell, lang).unwrap_or_else(|| {
                issues.push(MacroIssue::UnknownSpell { spell: slot.spell.clone() });
                slot.spell.clone()
            })
        })
        .collect();
    let named = |i: usize| {
        let bang = if spec.spells[i].keep_active { "!" } else { "" };
        format!("{bang}{}", names[i])
    };

    let mut lines = Vec::new();
    match spec.tooltip {
        Tooltip::Auto => lines.push("#showtooltip".to_string()),
        Tooltip::FirstSpell if !names.is_empty() => lines.push(format!("#showtooltip {}", names[0])),
        _ => {}
    }
    let extras = &spec.extras;
    if extras.dismount {
        lines.push("/dismount".into());
    }
    if extras.cancel_form {
        lines.push("/cancelform".into());
    }
    if extras.stop_casting {
        lines.push("/stopcasting".into());
    }
    if extras.auto_target {
        lines.push("/cleartarget [dead]".into());
        lines.push("/targetenemy [noharm]".into());
    }
    if extras.start_attack {
        lines.push("/startattack".into());
    }

    if !spec.spells.is_empty() {
        match spec.mode {
            Mode::Priority => {
                let parts: Vec<String> = spec
                    .spells
                    .iter()
                    .enumerate()
                    .map(|(i, slot)| join_condition(&slot.conditions(), &named(i)))
                    .collect();
                // Après un sort sans condition, les suivants ne peuvent jamais partir.
                if let Some(first) = spec.spells.iter().position(SpellSlot::is_unconditional) {
                    for slot in &spec.spells[first + 1..] {
                        issues.push(MacroIssue::Unreachable { spell: slot.spell.clone() });
                    }
                }
                lines.push(format!("/cast {}", parts.join("; ")));
            }
            Mode::EachLine => {
                for (i, slot) in spec.spells.iter().enumerate() {
                    lines.push(format!("/cast {}", join_condition(&slot.conditions(), &named(i))));
                }
            }
            Mode::Sequence => {
                if spec.spells.len() < 2 {
                    issues.push(MacroIssue::ShortSequence);
                }
                let mut resets = Vec::new();
                if spec.reset.target {
                    resets.push("target".to_string());
                }
                if spec.reset.combat {
                    resets.push("combat".to_string());
                }
                if let Some(s) = spec.reset.seconds.filter(|&s| s > 0) {
                    resets.push(s.to_string());
                }
                let reset = if resets.is_empty() { String::new() } else { format!("reset={} ", resets.join("/")) };
                // La cible et les conditions du premier sort s'appliquent à toute la séquence.
                let conditions = spec.spells[0].conditions();
                let mut list: Vec<String> = (0..spec.spells.len()).map(named).collect();
                if spec.reset.stop_at_end {
                    list.push("null".into());
                }
                let list = list.join(", ");
                lines.push(format!("/castsequence {}", join_condition(&conditions, &format!("{reset}{list}"))));
            }
        }
    }

    if extras.pet_attack {
        lines.push("/petattack".into());
    }

    let text = lines.join("\n");
    let length = text.chars().count();
    if length > MAX_LENGTH {
        issues.push(MacroIssue::TooLong { length });
    }
    MacroOutput { text, length, issues }
}

fn join_condition(conditions: &str, rest: &str) -> String {
    if conditions.is_empty() {
        rest.to_string()
    } else {
        format!("{conditions} {rest}")
    }
}

/// Sorts lançables de la classe, pour la liste de l'interface.
pub fn spells_for(class_id: &str) -> Vec<Spell> {
    SPELLS.get(class_id).cloned().unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn slot(spell: &str) -> SpellSlot {
        SpellSlot { spell: spell.into(), ..Default::default() }
    }

    fn spec(mode: Mode, spells: Vec<SpellSlot>) -> MacroSpec {
        MacroSpec { class_id: "hunter".into(), mode, spells, ..Default::default() }
    }

    #[test]
    fn every_class_has_castable_spells() {
        for class in ["warrior", "paladin", "hunter", "rogue", "priest", "shaman", "mage", "warlock", "druid"] {
            assert!(spells_for(class).len() > 25, "{class}");
        }
    }

    #[test]
    fn simple_cast_uses_the_client_language() {
        let s = spec(Mode::Priority, vec![slot("Arcane Shot")]);
        assert_eq!(build(&s, "fr").text, "#showtooltip\n/cast Tir des arcanes");
        assert_eq!(build(&s, "en").text, "#showtooltip\n/cast Arcane Shot");
    }

    #[test]
    fn mouseover_enemy_falls_back_to_target() {
        let s = spec(Mode::Priority, vec![SpellSlot { target: Target::MouseoverEnemy, ..slot("Scatter Shot") }]);
        assert_eq!(build(&s, "en").text, "#showtooltip\n/cast [@mouseover,harm,nodead][] Scatter Shot");
    }

    #[test]
    fn modifier_applies_to_every_target_clause() {
        let ally = SpellSlot { target: Target::MouseoverAlly, modifier: Some(Modifier::Shift), ..slot("Mend Pet") };
        let s = MacroSpec { tooltip: Tooltip::None, ..spec(Mode::Priority, vec![ally, slot("Arcane Shot")]) };
        assert_eq!(
            build(&s, "en").text,
            "/cast [@mouseover,help,nodead,mod:shift][help,nodead,mod:shift][@player,mod:shift] Mend Pet; Arcane Shot"
        );
    }

    #[test]
    fn spell_after_an_unconditional_one_is_flagged() {
        let s = spec(Mode::Priority, vec![slot("Arcane Shot"), slot("Multi-Shot")]);
        assert_eq!(build(&s, "en").issues, vec![MacroIssue::Unreachable { spell: "Multi-Shot".into() }]);
    }

    #[test]
    fn each_line_mode_writes_one_cast_per_spell() {
        let s = MacroSpec {
            tooltip: Tooltip::None,
            extras: Extras { start_attack: true, ..Default::default() },
            ..spec(Mode::EachLine, vec![slot("Raptor Strike"), slot("Mongoose Bite")])
        };
        assert_eq!(build(&s, "fr").text, "/startattack\n/cast Attaque du raptor\n/cast Morsure de la mangouste");
    }

    #[test]
    fn sequence_with_resets() {
        let s = MacroSpec {
            reset: SequenceReset { target: true, combat: true, seconds: Some(8), stop_at_end: false },
            ..spec(Mode::Sequence, vec![slot("Hunter's Mark"), slot("Serpent Sting")])
        };
        assert_eq!(
            build(&s, "fr").text,
            "#showtooltip\n/castsequence reset=target/combat/8 Marque du chasseur, Morsure de serpent"
        );
    }

    #[test]
    fn sequence_can_stop_after_the_last_spell() {
        let s = MacroSpec {
            tooltip: Tooltip::None,
            reset: SequenceReset { target: true, stop_at_end: true, ..Default::default() },
            ..spec(Mode::Sequence, vec![slot("Hunter's Mark"), slot("Serpent Sting")])
        };
        assert_eq!(build(&s, "en").text, "/castsequence reset=target Hunter's Mark, Serpent Sting, null");
    }

    #[test]
    fn keep_active_and_extras() {
        let s = MacroSpec {
            extras: Extras { auto_target: true, pet_attack: true, ..Default::default() },
            tooltip: Tooltip::FirstSpell,
            ..spec(Mode::Priority, vec![SpellSlot { keep_active: true, ..slot("Auto Shot") }])
        };
        assert_eq!(
            build(&s, "fr").text,
            "#showtooltip Tir automatique\n/cleartarget [dead]\n/targetenemy [noharm]\n/cast !Tir automatique\n/petattack"
        );
    }

    #[test]
    fn too_long_and_unknown_spells_are_reported() {
        let many = (0..30).map(|_| slot("Arcane Shot")).collect();
        let out = build(&spec(Mode::EachLine, many), "en");
        assert!(out.issues.iter().any(|i| matches!(i, MacroIssue::TooLong { .. })));
        let out = build(&spec(Mode::Priority, vec![slot("Fireball")]), "en");
        assert_eq!(out.issues, vec![MacroIssue::UnknownSpell { spell: "Fireball".into() }]);
    }
}
