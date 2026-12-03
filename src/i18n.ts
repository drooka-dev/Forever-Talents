import { createContext, useContext } from "react";
import type { GameClass, RuleError } from "./api";

export type Lang = "fr" | "en";
export type Localized<T> = Record<Lang, T>;

const STORAGE_KEY = "lang";

// Préférence enregistrée, sinon langue du navigateur.
export function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "fr" || saved === "en") return saved;
  } catch {
    // Stockage indisponible (navigation privée…) : on se rabat sur le navigateur.
  }
  return navigator.language.toLowerCase().startsWith("fr") ? "fr" : "en";
}

export function saveLang(lang: Lang) {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Sans stockage, le choix vaut pour la session en cours.
  }
  document.documentElement.lang = lang;
}

const STRINGS = {
  fr: {
    loading: "Chargement…",
    calculator: "Calculateur",
    guide: "Guide",
    data: "Données",
    level: "Niveau",
    pointsLeft: "points restants",
    add: "+ Ajouter",
    remove: "− Retirer",
    touchAction: "Action au toucher",
    copyLink: "Copier le lien",
    openSite: "Ouvrir sur le site ↗",
    resetAll: "Tout réinitialiser",
    resetTree: "Réinitialiser cet arbre",
    importPlaceholder: "Coller un lien wowforevertalent.com pour l'importer…",
    import: "Importer",
    imported: "Build importé",
    copied: "Lien copié",
    loaded: (name: string) => `Build ${name} chargé`,
    rank: (r: number, max: number) => `Rang ${r}/${max}`,
    nextRank: "Rang suivant :",
    needsPoints: (points: number, name: string) => `Nécessite ${points} points dans ${name}`,
    hintMouse: "Clic gauche : ajouter · Clic droit : retirer",
    hintTouch: "Touchez pour ajouter, ou passez en mode « Retirer »",
    guideTitle: (cls: string) => `Builds recommandés · ${cls}`,
    keyTalents: "Talents clés",
    vsPve: "Par rapport au PvE",
    load: "Charger",
    sourceBuilds: "Builds : recommandations principales des guides",
    sourceTexts: "Textes des talents : Wowhead et wowforevertalent.com",
    language: "Langue",
    macros: "Macros",
    macrosTitle: (cls: string) => `Macros · ${cls}`,
    macroHint:
      "Copiez une macro puis collez-la dans le jeu (/macro). Les noms des sorts suivent la langue choisie : gardez FR pour un client français, EN pour un client anglais.",
    all: "Toutes",
    copyMacro: "Copier la macro",
    macroCopied: "Macro copiée",
    template: "Modèle courant",
    builder: {
      title: "Générateur de macro",
      ready: "Macros prêtes à l'emploi",
      clear: "Tout effacer",
      search: "Rechercher un sort…",
      empty: "Cliquez sur un sort à gauche pour l'ajouter.",
      mode: {
        priority: ["Priorité", "Le premier sort dont les conditions sont remplies part (ex. Maj pour un autre sort)."],
        eachLine: ["À la suite", "Le jeu tente chaque sort à chaque appui ; un seul sort à temps de recharge global part."],
        sequence: ["Séquence", "Un sort de plus à chaque appui, puis la séquence recommence."],
      },
      target: {
        current: "Cible actuelle",
        mouseoverEnemy: "Survol ennemi, sinon cible",
        mouseoverAlly: "Survol allié, cible, sinon moi",
        player: "Moi-même",
        cursor: "Sous le curseur",
        targetOfTarget: "Cible de ma cible",
      },
      sequenceTarget: "Cible de la séquence",
      noModifier: "Sans touche",
      modifier: { shift: "Maj enfoncée", ctrl: "Ctrl enfoncée", alt: "Alt enfoncée" },
      anyCombat: "Toujours",
      combat: { in: "En combat", out: "Hors combat" },
      keepActive: "Ne pas désactiver (!)",
      keepActiveHint: "Pour Tir automatique, Camouflage, Rôder… : appuyer de nouveau ne les coupe pas.",
      moveUp: "Monter",
      moveDown: "Descendre",
      removeSpell: "Retirer",
      reset: "Recommencer la séquence :",
      resetTarget: "au changement de cible",
      resetCombat: "en fin de combat",
      resetSeconds: "après (secondes)",
      stopAtEnd: "s'arrêter au dernier sort",
      stopAtEndHint: "Ajoute « null » : une fois la séquence terminée, la macro ne relance rien jusqu'à la remise à zéro.",
      options: "Options",
      extras: {
        dismount: "Descendre de monture",
        cancelForm: "Quitter la forme",
        stopCasting: "Interrompre l'incantation en cours",
        autoTarget: "Viser l'ennemi le plus proche",
        startAttack: "Lancer l'attaque auto",
        petAttack: "Envoyer le familier",
      },
      tooltip: { label: "Icône", auto: "Sort qui va partir", firstSpell: "Premier sort", none: "Aucune" },
      length: (n: number) => `${n}/255 caractères`,
      issues: {
        tooLong: (n: number) => `Trop longue (${n} caractères) : le jeu limite les macros à 255.`,
        unknownSpell: (s: string) => `Sort introuvable pour cette classe : ${s}`,
        unreachable: (s: string) => `${s} ne partira jamais : le sort qui le précède n'a aucune condition.`,
        shortSequence: "Une séquence a besoin d'au moins deux sorts.",
      },
    },
  },
  en: {
    loading: "Loading…",
    calculator: "Calculator",
    guide: "Guide",
    data: "Data",
    level: "Level",
    pointsLeft: "points left",
    add: "+ Add",
    remove: "− Remove",
    touchAction: "Tap action",
    copyLink: "Copy link",
    openSite: "Open on the site ↗",
    resetAll: "Reset all",
    resetTree: "Reset this tree",
    importPlaceholder: "Paste a wowforevertalent.com link to import it…",
    import: "Import",
    imported: "Build imported",
    copied: "Link copied",
    loaded: (name: string) => `${name} build loaded`,
    rank: (r: number, max: number) => `Rank ${r}/${max}`,
    nextRank: "Next rank:",
    needsPoints: (points: number, name: string) => `Requires ${points} points in ${name}`,
    hintMouse: "Left click: add · Right click: remove",
    hintTouch: "Tap to add, or switch to “Remove” mode",
    guideTitle: (cls: string) => `Recommended builds · ${cls}`,
    keyTalents: "Key talents",
    vsPve: "Compared to PvE",
    load: "Load",
    sourceBuilds: "Builds: main recommendations from the guides",
    sourceTexts: "Talent texts: Wowhead and wowforevertalent.com",
    language: "Language",
    macros: "Macros",
    macrosTitle: (cls: string) => `Macros · ${cls}`,
    macroHint:
      "Copy a macro and paste it in game (/macro). Spell names follow the selected language: keep EN for an English client, FR for a French one.",
    all: "All",
    copyMacro: "Copy macro",
    macroCopied: "Macro copied",
    template: "Common template",
    builder: {
      title: "Macro builder",
      ready: "Ready-made macros",
      clear: "Clear all",
      search: "Search a spell…",
      empty: "Click a spell on the left to add it.",
      mode: {
        priority: ["Priority", "The first spell whose conditions are met is cast (e.g. Shift for another spell)."],
        eachLine: ["One after another", "The game tries each spell on every press; only one spell on the global cooldown goes off."],
        sequence: ["Sequence", "One more spell on each press, then the sequence starts over."],
      },
      target: {
        current: "Current target",
        mouseoverEnemy: "Mouseover enemy, else target",
        mouseoverAlly: "Mouseover ally, target, else me",
        player: "Myself",
        cursor: "At cursor",
        targetOfTarget: "Target of target",
      },
      sequenceTarget: "Sequence target",
      noModifier: "No key",
      modifier: { shift: "Shift held", ctrl: "Ctrl held", alt: "Alt held" },
      anyCombat: "Always",
      combat: { in: "In combat", out: "Out of combat" },
      keepActive: "Don't toggle off (!)",
      keepActiveHint: "For Auto Shot, Stealth, Prowl…: pressing again won't turn them off.",
      moveUp: "Move up",
      moveDown: "Move down",
      removeSpell: "Remove",
      reset: "Restart the sequence:",
      resetTarget: "on target change",
      resetCombat: "when combat ends",
      resetSeconds: "after (seconds)",
      stopAtEnd: "stop at the last spell",
      stopAtEndHint: "Adds “null”: once the sequence is done, the macro casts nothing until it resets.",
      options: "Options",
      extras: {
        dismount: "Dismount",
        cancelForm: "Leave shapeshift form",
        stopCasting: "Interrupt the current cast",
        autoTarget: "Target the nearest enemy",
        startAttack: "Start auto attack",
        petAttack: "Send the pet",
      },
      tooltip: { label: "Icon", auto: "Spell about to be cast", firstSpell: "First spell", none: "None" },
      length: (n: number) => `${n}/255 characters`,
      issues: {
        tooLong: (n: number) => `Too long (${n} characters): the game limits macros to 255.`,
        unknownSpell: (s: string) => `Spell not found for this class: ${s}`,
        unreachable: (s: string) => `${s} will never be cast: the spell before it has no condition.`,
        shortSequence: "A sequence needs at least two spells.",
      },
    },
  },
} satisfies Localized<Record<string, unknown>>;

export type Strings = (typeof STRINGS)["fr"];

export interface I18n {
  lang: Lang;
  t: Strings;
  loc: <T>(value: Localized<T>) => T;
  setLang: (lang: Lang) => void;
}

export function makeI18n(lang: Lang, setLang: (lang: Lang) => void): I18n {
  return { lang, t: STRINGS[lang], loc: (value) => value[lang], setLang };
}

export const I18nContext = createContext<I18n | null>(null);

export function useI18n(): I18n {
  const i18n = useContext(I18nContext);
  if (!i18n) throw new Error("useI18n hors de I18nContext");
  return i18n;
}

const ERRORS: Localized<Record<string, string>> = {
  fr: {
    unknownClass: "Classe inconnue",
    invalidLevel: "Niveau invalide",
    invalidBuild: "Build invalide",
    tooManyPoints: "Trop de points pour ce niveau",
    maxRank: "Rang maximum atteint",
    noPointsLeft: "Plus aucun point disponible",
    nothingToRemove: "Aucun point à retirer",
    neededBelow: "Des talents plus bas dépendent de ces points",
    invalidLink: "Lien non reconnu",
  },
  en: {
    unknownClass: "Unknown class",
    invalidLevel: "Invalid level",
    invalidBuild: "Invalid build",
    tooManyPoints: "Too many points for this level",
    maxRank: "Maximum rank reached",
    noPointsLeft: "No points left",
    nothingToRemove: "No points to remove",
    neededBelow: "Talents further down depend on these points",
    invalidLink: "Unrecognized link",
  },
};

/** Message lisible pour une règle refusée par le cœur Rust. */
export function formatError(error: unknown, i18n: I18n, gameClass: GameClass): string {
  if (typeof error !== "object" || error === null || !("code" in error)) return String(error);
  const e = error as RuleError;
  const { t, loc, lang } = i18n;
  switch (e.code) {
    case "rowLocked":
      return t.needsPoints(e.required, loc(gameClass.trees[e.tree].name));
    case "prerequisite":
      return t.needsPoints(e.points, loc(gameClass.trees[e.tree].talents[e.talent].name));
    case "dependent": {
      const name = loc(gameClass.trees[e.tree].talents[e.talent].name);
      return lang === "fr" ? `${name} dépend de ce talent` : `${name} depends on this talent`;
    }
    default:
      return ERRORS[lang][e.code] ?? e.code;
  }
}
