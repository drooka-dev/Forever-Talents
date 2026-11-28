// Génère src/data/guides.json à partir des builds publiés par Wowhead Forever
// (scripts/raw/wowhead-builds.json, extrait des pages « Talent Builds » et « Leveling Tips »).
//
// Pour chaque spécialisation et chaque mode, on garde les builds de la section correspondante
// dans l'ordre de la page : le premier est la recommandation principale de Wowhead.
// Le cœur Rust retient le premier candidat qui respecte les règles de wowforevertalent.com.
// Usage : node scripts/import-guides.mjs
import { readFileSync, writeFileSync } from "node:fs";

const talents = JSON.parse(readFileSync("src/data/talents.json", "utf8"));
const wowhead = JSON.parse(readFileSync("scripts/raw/wowhead-builds.json", "utf8"));

const SPECS = {
  warrior: ["arms", "fury", "protection"],
  paladin: ["holy", "protection", "retribution"],
  hunter: ["beast-mastery", "marksmanship", "survival"],
  rogue: ["assassination", "combat", "subtlety"],
  priest: ["discipline", "holy", "shadow"],
  shaman: ["elemental", "enhancement", "restoration"],
  mage: ["arcane", "fire", "frost"],
  warlock: ["affliction", "demonology", "destruction"],
  druid: ["balance", "feral", "restoration"],
};

const isPvp = (b) => /pvp/i.test(b.head ?? "");
const isLeveling = (b) => b.kind === "leveling" || /leveling|open world/i.test(b.head ?? "");

// Les anciens builds citent parfois des talents renommés depuis : Wowhead lit alors leurs
// chiffres tels quels dans la disposition actuelle, et on fait de même.
function resolve(b, gameClass) {
  if (!b.err && !b.trees.flat().some((t) => t.err)) return b;
  const digits = b.hash.replace(/^v(2|kndmh|gakgd)/, "").split("_")[0].split("-");
  const trees = gameClass.trees.map((tree, k) =>
    [...(digits[k] ?? "")].flatMap((d, i) => {
      const t = tree.talents[i];
      return Number(d) && t ? [[t.row, t.col, Math.min(Number(d), t.maxRank)]] : [];
    }),
  );
  return { ...b, trees };
}
const points = (b) => b.trees.flat().reduce((n, t) => n + t[2], 0);

// Section(s) de chaque mode. En PvE, la première section de la page (hors PvP et leveling)
// est la recommandation principale, qu'elle s'appelle « Raid », « Standard Build »…
const SLOTS = {
  pve: [(b) => !isPvp(b) && !isLeveling(b)],
  pvp: [isPvp],
  pex: [(b) => b.kind === "leveling", (b) => isLeveling(b)],
};

// Le druide farouche a deux rôles en PvE : ours (tank) et félin (dégâts).
const VARIANTS = {
  "druid/feral": {
    pve: [
      { variant: "bear", test: (b) => /tank/i.test(b.head) && !isLeveling(b) },
      { variant: "cat", test: (b) => !/tank/i.test(b.head) && !isPvp(b) && !isLeveling(b) && /pve/i.test(b.head) },
    ],
  },
};

function toRanks(gameClass, build) {
  return gameClass.trees.map((tree, k) => {
    const ranks = tree.talents.map(() => 0);
    for (const [row, col, rank] of build.trees[k]) {
      const i = tree.talents.findIndex((t) => t.row === row && t.col === col);
      if (i < 0) throw new Error(`${gameClass.id} : aucun talent en ligne ${row}, colonne ${col}`);
      ranks[i] = rank;
    }
    return ranks;
  });
}

function candidates(gameClass, pool, tests) {
  const seen = new Set();
  const list = [];
  for (const test of tests) {
    for (const b of pool.filter(test)) {
      if (seen.has(b.hash)) continue;
      seen.add(b.hash);
      list.push({ ranks: toRanks(gameClass, b), source: b.url, section: b.head });
    }
  }
  return list;
}

const guides = [];
for (const gameClass of talents.classes) {
  SPECS[gameClass.id].forEach((spec, tree) => {
    const pool = wowhead.filter((b) => b.c === gameClass.id && b.s === spec).map((b) => resolve(b, gameClass));
    // En leveling, le build final (le plus de points) passe devant les paliers intermédiaires.
    const byPoints = [...pool].sort((a, b) => points(b) - points(a));
    for (const [mode, tests] of Object.entries(SLOTS)) {
      const variants = VARIANTS[`${gameClass.id}/${spec}`]?.[mode] ?? [{ variant: null }];
      for (const { variant, test } of variants) {
        const list = candidates(gameClass, mode === "pex" ? byPoints : pool, test ? [test] : tests);
        guides.push({ id: [gameClass.id, spec, mode, variant].filter(Boolean).join("-"), classId: gameClass.id, tree, mode, variant, candidates: list });
      }
    }
  });
}

writeFileSync(
  "src/data/guides.json",
  JSON.stringify({ source: { name: "Wowhead Forever", url: "https://www.wowhead.com/forever/guides/classes" }, guides }),
);
const empty = guides.filter((g) => g.candidates.length === 0).map((g) => g.id);
console.log(`${guides.length} recommandations, ${guides.reduce((n, g) => n + g.candidates.length, 0)} builds candidats`);
if (empty.length) console.log(`Sans candidat : ${empty.join(", ")}`);
