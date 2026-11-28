// Textes courts du guide. Les builds eux-mêmes viennent de Wowhead (src/data/guides.json),
// les noms et effets des talents de src/data/talents.json.
import type { Mode } from "./api";
import type { Localized } from "./i18n";

export const MODES: Record<Mode, { label: string; title: Localized<string>; intro: Localized<string> }> = {
  pve: {
    label: "PvE",
    title: { fr: "Donjons et raids", en: "Dungeons and raids" },
    intro: {
      fr: "Dégâts, soins ou tenue maximum sur la durée ; le groupe gère le contrôle.",
      en: "Maximum sustained damage, healing or mitigation; the group handles control.",
    },
  },
  pvp: {
    label: "PvP",
    title: { fr: "Joueur contre joueur", en: "Player versus player" },
    intro: {
      fr: "Moins de dégâts bruts, plus de contrôle, de survie et de mobilité.",
      en: "Less raw damage, more control, survival and mobility.",
    },
  },
  pex: {
    label: "PEX",
    title: { fr: "Montée en niveau", en: "Leveling" },
    intro: {
      fr: "Tuer vite et enchaîner sans pause, du niveau 10 au niveau 60.",
      en: "Kill fast and chain pulls without downtime, from level 10 to 60.",
    },
  },
};

export const VARIANTS: Record<"bear" | "cat", Localized<string>> = {
  bear: { fr: "Ours · tank", en: "Bear · tank" },
  cat: { fr: "Félin · dégâts", en: "Cat · damage" },
};

const tag = (fr: string, en: string): Localized<string> => ({ fr, en });

// Rôle de chaque spécialisation, dans l'ordre des arbres de la classe.
export const SPEC_TAGS: Record<string, Localized<string>[]> = {
  warrior: [tag("Mêlée · arme à deux mains", "Melee · two-hander"), tag("Mêlée · deux armes", "Melee · dual wield"), tag("Tank", "Tank")],
  paladin: [tag("Soigneur", "Healer"), tag("Tank", "Tank"), tag("Mêlée · arme à deux mains", "Melee · two-hander")],
  hunter: [tag("Distance · familier", "Ranged · pet"), tag("Distance · tirs", "Ranged · shots"), tag("Distance · pièges et mêlée", "Ranged · traps and melee")],
  rogue: [tag("Mêlée · poisons", "Melee · poisons"), tag("Mêlée · armes", "Melee · weapons"), tag("Mêlée · camouflage", "Melee · stealth")],
  priest: [tag("Soigneur · boucliers", "Healer · shields"), tag("Soigneur · groupe", "Healer · group"), tag("Sorts · ombre", "Caster · shadow")],
  shaman: [tag("Sorts · foudre", "Caster · lightning"), tag("Mêlée · Frappe-tempête", "Melee · Stormstrike"), tag("Soigneur", "Healer")],
  mage: [tag("Sorts · arcanes", "Caster · arcane"), tag("Sorts · feu", "Caster · fire"), tag("Sorts · givre et contrôle", "Caster · frost and control")],
  warlock: [tag("Sorts · dégâts sur la durée", "Caster · damage over time"), tag("Sorts · démon", "Caster · demon"), tag("Sorts · dégâts directs", "Caster · direct damage")],
  druid: [tag("Sorts · nature et arcanes", "Caster · nature and arcane"), tag("Ours ou félin", "Bear or cat"), tag("Soigneur · sur la durée", "Healer · over time")],
};
