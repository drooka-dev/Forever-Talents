// Génère src/data/macros.json à partir de scripts/macros-source.mjs.
// Chaque {Nom de sort} est vérifié dans les sorts de WoW Forever (Wowhead) puis remplacé par
// son nom anglais ou français. Le script échoue si un sort n'existe pas ou si une macro
// dépasse 255 caractères, la limite du jeu.
// Usage : node scripts/build-macros.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { MACROS, SOURCES } from "./macros-source.mjs";

const MAX_LENGTH = 255;
const spells = JSON.parse(readFileSync("scripts/raw/wowhead-spell-names.json", "utf8"));
const talents = JSON.parse(readFileSync("src/data/talents.json", "utf8"));

// Sorts appris chez les maîtres de classe, puis sorts donnés par les talents.
const all = Object.assign({}, ...Object.values(spells));
for (const c of talents.classes)
  for (const tree of c.trees) for (const t of tree.talents) all[t.name.en] ??= t.name.fr;

const errors = [];
function translate(cls, code, lang) {
  return code.replace(/\{([^}]+)\}/g, (_, name) => {
    const fr = spells[cls]?.[name] ?? all[name];
    if (!fr) errors.push(`${cls} : sort inconnu dans WoW Forever : ${name}`);
    return lang === "fr" ? (fr ?? name) : name;
  });
}

const out = {};
for (const [cls, list] of Object.entries(MACROS)) {
  out[cls] = list.map((macro, i) => {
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
writeFileSync("src/data/macros.json", JSON.stringify(out, null, 1));
console.log(`${Object.values(out).flat().length} macros écrites dans src/data/macros.json`);
