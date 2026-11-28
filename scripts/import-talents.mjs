// Génère src/data/talents.json (français + anglais) à partir des instantanés de scripts/raw :
// - wowforevertalent.json : structure des arbres (ordre, positions, prérequis), version du lien
//   de partage et textes calculés par rang
// - wowhead-talents.json  : noms et descriptions de Wowhead Forever, qui traduit tous les talents
// Usage : node scripts/import-talents.mjs
import { readFileSync, writeFileSync } from "node:fs";

const site = JSON.parse(readFileSync("scripts/raw/wowforevertalent.json", "utf8"));
const wowhead = JSON.parse(readFileSync("scripts/raw/wowhead-talents.json", "utf8"));

// Coût des sorts : wowforevertalent.com en laisse quelques-uns en anglais côté français.
const COST_FR = [
  [/^(\d+) Rage$/, "$1 rage"],
  [/^(\d+) Energy$/, "$1 énergie"],
  [/^(\d+) Mana$/, "$1 mana"],
  [/^([\d.]+)% of base mana$/, "$1 % du mana de base"],
  [/^(\d+) yd range$/, "$1 mètres de portée"],
  [/^(\d+)-(\d+) yd range$/, "$1-$2 mètres de portée"],
  [/^Enemy: (\d+) yd range$/, "Ennemi : $1 mètres de portée"],
  [/^Friendly: (\d+) yd range$/, "Allié : $1 mètres de portée"],
  [/^Melee Range$/, "portée de mêlée"],
  [/^Instant$/, "Instantané"],
  [/^Channeled$/, "Canalisé"],
  [/^([\d.]+) sec cast$/, "$1 s d’incantation"],
  [/^([\d.]+) sec cooldown$/, "$1 s de recharge"],
  [/^([\d.]+) min cooldown$/, "$1 min de recharge"],
  [/^(\d+) to (\d+) Combo Points$/, "$1 à $2 points de combo"],
  [/^Requires Battle Stance$/, "Requiert la posture de combat"],
  [/^Requires Shields$/, "Nécessite bouclier"],
  [/^Requires Daggers$/, "Nécessite dagues"],
  [/^Requires Cat Form$/, "Nécessite Forme de félin"],
  [/^Requires Bear Form, Dire Bear Form$/, "Nécessite la forme d’ours ou d’ours redoutable"],
  [/^Reagents: Soul Shard$/, "Composants : Fragment d’âme"],
  [/^Tools: Water Totem$/, "Outils : Totem d’eau"],
];

// Descriptions restées en anglais dans les deux sources, traduites avec les noms officiels des sorts.
const RANKS_FR = {
  "Arctic Reach": (n) =>
    `Augmente de ${n * 10} % la portée de vos sorts Éclair de givre, Javelot de glace et Blizzard, ainsi que le rayon de vos sorts Nova de givre et Cône de froid.`,
};

function costFr(cost) {
  if (!cost.fr) return null;
  if (cost.fr !== cost.en) return cost.fr;
  return cost.en
    .split(" | ")
    .map((part) => {
      const rule = COST_FR.find(([re]) => re.test(part));
      if (!rule) throw new Error(`Coût non traduit : ${part}`);
      return part.replace(rule[0], rule[1]).replace(/(\d)\.(\d)/g, "$1,$2");
    })
    .join(" | ");
}

// L'arbre Wowhead correspondant est celui qui partage le plus d'icônes avec le nôtre.
function wowheadTree(tree) {
  const icons = new Set(tree.talents.map((t) => t.icon));
  return Object.values(wowhead.trees).reduce((best, w) => {
    const score = w.talents.filter((t) => icons.has(t.icon)).length;
    return score > best.score ? { score, tree: w } : best;
  }, { score: -1 }).tree;
}

const problems = [];
const classes = site.classes.map((c) => ({
  id: c.id,
  icon: c.icon,
  name: c.name,
  trees: c.trees.map((tree) => {
    const wh = wowheadTree(tree);
    return {
      id: tree.id,
      icon: tree.icon,
      background: tree.background,
      name: tree.name,
      talents: tree.talents.map((t) => {
        const w = wh.talents.find((x) => x.row === t.row && x.col === t.col && x.max === t.maxRank);
        if (!w) problems.push(`${c.id} : ${t.name.en} absent de Wowhead`);
        // Texte du site s'il est vraiment traduit, sinon celui de Wowhead.
        const manual = RANKS_FR[t.name.en];
        const ranksFr = t.ranks.fr.map((text, i) => {
          if (text !== t.ranks.en[i]) return text;
          if (manual) return manual(i + 1);
          return w?.ranks.fr?.[i] ?? text;
        });
        return {
          id: t.id,
          row: t.row,
          col: t.col,
          maxRank: t.maxRank,
          icon: t.icon,
          prerequisite: t.prerequisite,
          name: { fr: w?.name.fr ?? t.name.fr, en: t.name.en },
          cost: t.cost.en ? { fr: costFr(t.cost), en: t.cost.en } : null,
          ranks: { fr: ranksFr, en: t.ranks.en },
        };
      }),
    };
  }),
}));

writeFileSync("src/data/talents.json", JSON.stringify({ version: site.version, classes }));
const talents = classes.flatMap((c) => c.trees.flatMap((t) => t.talents));
const untranslated = talents.flatMap((t) => t.ranks.fr.filter((r, i) => r === t.ranks.en[i])).length;
console.log(`${talents.length} talents (version ${site.version}), descriptions encore en anglais : ${untranslated}`);
if (problems.length) console.log(problems.join("\n"));
