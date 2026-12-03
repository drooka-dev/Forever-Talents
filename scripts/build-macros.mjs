// Génère, à partir des sorts WoW Forever relevés sur Wowhead (scripts/raw/wowhead-spells.json) :
// - src/data/spells.json : sorts lançables de chaque classe (maîtres de classe + talents actifs),
//   en anglais et en français, avec leur icône. Utilisé par le générateur de macros.
// - src/data/macros.json : macros prêtes à l'emploi de scripts/macros-source.mjs. Chaque
//   {Nom de sort} est vérifié puis remplacé par son nom anglais ou français. Le script échoue
//   si un sort n'existe pas ou si une macro dépasse 255 caractères, la limite du jeu.
// Usage : node scripts/build-macros.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { MACROS, SOURCES } from "./macros-source.mjs";

const MAX_LENGTH = 255;
const trained = JSON.parse(readFileSync("scripts/raw/wowhead-spells.json", "utf8"));
const talents = JSON.parse(readFileSync("src/data/talents.json", "utf8"));

// Sorts lançables par classe : ceux des maîtres, puis les talents qui donnent une technique
// (ceux-là ont un coût).
const spells = {};
for (const c of talents.classes) {
  const list = trained[c.id].filter((s) => !s.passive).map(({ en, fr, icon }) => ({ en, fr, icon }));
  for (const tree of c.trees)
    for (const t of tree.talents)
      if (t.cost && !list.some((s) => s.en === t.name.en)) list.push({ en: t.name.en, fr: t.name.fr, icon: t.icon });
  spells[c.id] = list.sort((a, b) => a.en.localeCompare(b.en));
}

// Pour traduire, on accepte aussi les sorts d'une autre classe (Bénédiction de protection…).
const all = Object.fromEntries(
  [...Object.values(trained).flat(), ...Object.values(spells).flat()].map((s) => [s.en, s.fr]),
);

const errors = [];
function translate(cls, code, lang) {
  return code.replace(/\{([^}]+)\}/g, (_, name) => {
    const fr = spells[cls].find((s) => s.en === name)?.fr ?? all[name];
    if (!fr) errors.push(`${cls} : sort inconnu dans WoW Forever : ${name}`);
    return lang === "fr" ? (fr ?? name) : name;
  });
}

const macros = {};
for (const [cls, list] of Object.entries(MACROS)) {
  macros[cls] = list.map((macro, i) => {
    const code = { fr: translate(cls, macro.code, "fr"), en: translate(cls, macro.code, "en") };
    for (const [lang, text] of Object.entries(code))
      if (text.length > MAX_LENGTH) errors.push(`${cls} #${i + 1} (${lang}) : ${text.length} caractères`);
    return {
      id: `${cls}-${i + 1}`,
      kind: macro.kind,
      title: macro.title,
      text: macro.text,
      code,
      source: macro.source === "wowhead" ? SOURCES[cls] : null,
    };
  });
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
writeFileSync("src/data/spells.json", JSON.stringify(spells));
writeFileSync("src/data/macros.json", JSON.stringify(macros, null, 1));
console.log(
  `${Object.values(spells).flat().length} sorts dans src/data/spells.json, ` +
    `${Object.values(macros).flat().length} macros dans src/data/macros.json`,
);
