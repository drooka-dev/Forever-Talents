// Génère src/data/guides.json à partir des instantanés de scripts/raw :
// - wowforever.gg.json : builds Leveling / Donjons / Raids / PvP publiés par wowforever.gg
// - popular.json       : taux de choix de chaque talent sur wowforevertalent.com
// Usage : node scripts/import-guides.mjs
import { readFileSync, writeFileSync } from "node:fs";

const ours = JSON.parse(readFileSync("src/data/talents.json", "utf8"));
const gg = JSON.parse(readFileSync("scripts/raw/wowforever-gg.json", "utf8"));
const popular = JSON.parse(readFileSync("scripts/raw/popular.json", "utf8"));

const MODES = { leveling: ["pex", "Leveling"], Dungeons: ["pve", "Donjons"], Raids: ["pve", "Raids"], PvP: ["pvp", "PvP"] };
const VARIANTS = { "without a pet": "sans familier", "Bear (tank)": "Ours (tank)", "Cat (DPS)": "Félin (DPS)" };

// Corrections quand les règles de wowforevertalent.com diffèrent de celles de wowforever.gg.
// Les points sont déplacés au plus près pour garder les seuils de 5 points par ligne.
const QUICK_GETAWAY =
  "Sur wowforevertalent.com, Quick Getaway exige Dirty Tricks 2/2 (pas sur wowforever.gg).";
const ADJUSTMENTS = {
  "rogue-assassination-pvp": { changes: { "2-2-4": 2, "2-3-1": -1, "2-3-3": -1 }, note: QUICK_GETAWAY },
  "rogue-combat-pvp": { changes: { "2-2-4": 2, "2-3-1": -1, "2-3-3": -1 }, note: QUICK_GETAWAY },
  "rogue-subtlety-dungeons": { changes: { "2-2-4": 1, "2-3-1": -1 }, note: QUICK_GETAWAY },
};

function adjust(id, gameClass, ranks) {
  const fix = ADJUSTMENTS[id];
  if (!fix) return null;
  const parts = [];
  for (const [talentId, delta] of Object.entries(fix.changes)) {
    const tree = Number(talentId.split("-")[0]);
    const i = gameClass.trees[tree].talents.findIndex((t) => t.id === talentId);
    ranks[tree][i] += delta;
    parts.push(`${gameClass.trees[tree].talents[i].name} ${delta > 0 ? "+" : ""}${delta}`);
  }
  return `${fix.note} Ajustement : ${parts.join(", ")}.`;
}

// Les deux sites n'ont pas toujours la même disposition des arbres : on cherche d'abord
// à la même position, sinon par icône dans le même arbre.
function locate(gameClass, [tree, row, col, maxRank, icon]) {
  const talents = gameClass.trees[tree].talents;
  let i = talents.findIndex((t) => t.row === row && t.col === col && t.maxRank === maxRank);
  if (i < 0) {
    const byIcon = talents.flatMap((t, j) => (t.icon === icon && t.maxRank === maxRank ? [j] : []));
    if (byIcon.length === 1) i = byIcon[0];
  }
  return i < 0 ? null : [tree, i];
}

const result = {
  sources: {
    builds: { name: "wowforever.gg", url: "https://wowforever.gg/en/builds/", updatedAt: gg.updatedAt },
    popularity: {
      name: "wowforevertalent.com",
      url: "https://wowforevertalent.com/",
      updatedAt: popular.hunter.updated.slice(0, 10),
    },
  },
  classes: {},
};
const problems = [];

for (const gameClass of ours.classes) {
  const specs = [];
  const builds = [];
  for (const b of gg.builds.filter((x) => x.cls === gameClass.id)) {
    if (!specs.includes(b.spec)) specs.push(b.spec);
    const specIndex = specs.indexOf(b.spec);
    const [mode, variant] = b.mode.split(" · ");
    const [kind, label] = MODES[mode];
    const context = variant ? `${label} · ${VARIANTS[variant] ?? variant}` : label;
    const href = b.hrefs[b.hrefs.length - 1];
    const encoded = decodeURIComponent(href.match(/build=2\.[a-z]+\.([^&#]*)/)[1]);
    const ranks = gameClass.trees.map((t) => t.talents.map(() => 0));
    for (const part of encoded.split("_").filter(Boolean)) {
      const [id, rank] = part.split("-");
      const where = locate(gameClass, gg.talents[gameClass.id][id]);
      if (!where) {
        problems.push(`${gameClass.id}/${b.spec}/${mode} : talent ${id} introuvable`);
        continue;
      }
      ranks[where[0]][where[1]] = Number(rank);
    }
    const id = `${gameClass.id}-${b.spec}-${mode.toLowerCase()}`;
    const note = adjust(id, gameClass, ranks);
    builds.push({
      id,
      mode: kind,
      context,
      tree: specIndex,
      ranks,
      source: new URL(href, "https://wowforever.gg").href,
      ...(note && { note }),
    });
  }
  const p = popular[gameClass.id];
  result.classes[gameClass.id] = {
    popularity: { builds: p.complete, spec: p.spec, pickRates: p.pickRates },
    builds,
  };
}

writeFileSync("src/data/guides.json", JSON.stringify(result));
const count = Object.values(result.classes).reduce((n, c) => n + c.builds.length, 0);
console.log(`${count} builds écrits dans src/data/guides.json`);
if (problems.length) console.log(problems.join("\n"));
