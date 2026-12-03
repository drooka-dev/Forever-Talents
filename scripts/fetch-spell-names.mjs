// Récupère le nom anglais et français des sorts de chaque classe sur Wowhead Forever,
// pour vérifier les macros et les traduire (le client français attend les noms français).
// Entrée : scripts/raw/wowhead-ability-ids.json (sorts appris chez les maîtres, par classe)
//          + quelques sorts de familiers et de démons, absents de cette liste.
// Sortie : scripts/raw/wowhead-spells.json { classe: [{ en, fr, icon, passive }] }
// Usage : node scripts/fetch-spell-names.mjs
import { readFileSync, writeFileSync } from "node:fs";

const ids = JSON.parse(readFileSync("scripts/raw/wowhead-ability-ids.json", "utf8"));
const EXTRA = {
  hunter: [2649, 7371, 23099], // Grondement, Charge et Course du familier
  warlock: [2947, 7812, 19244, 6358], // Bouclier de feu, Sacrifice, Verrou magique, Séduction
};
const CONCURRENCY = 4;

async function spell(id, lang) {
  const path = lang === "fr" ? "forever/fr/tooltip/spell" : "forever/tooltip/spell";
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(`https://nether.wowhead.com/${path}/${id}`, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (res.ok) {
      const j = await res.json();
      // Un sort qu'on peut lancer affiche un temps d'incantation, une portée, un coût ou une
      // recharge ; les passifs (inutiles dans une macro) n'ont rien de tout ça.
      const castable =
        /Instant|sec cast|Channeled|Next Melee|yd range|Melee Range|cooldown|of base mana|>\d+ (Mana|Rage|Energy)</.test(j.tooltip ?? "");
      return j.name ? { name: j.name, icon: j.icon, passive: !castable } : null;
    }
    await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
  }
  return null;
}

async function pool(items, work) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < items.length) {
        const i = next++;
        results[i] = await work(items[i]);
      }
    }),
  );
  return results;
}

const out = {};
for (const [cls, classIds] of Object.entries(ids)) {
  const all = [...classIds, ...(EXTRA[cls] ?? [])];
  const en = await pool(all, (id) => spell(id, "en"));
  // Un seul appel en français par sort : les rangs d'un même sort partagent le nom.
  const first = new Map();
  all.forEach((id, i) => en[i] && !first.has(en[i].name) && first.set(en[i].name, { id, ...en[i] }));
  const list = [...first.values()];
  const fr = await pool(list, (s) => spell(s.id, "fr"));
  out[cls] = list.map((s, i) => ({ en: s.name, fr: fr[i]?.name ?? s.name, icon: s.icon, passive: s.passive }));
  console.log(`${cls} : ${list.length} sorts`);
}
writeFileSync("scripts/raw/wowhead-spells.json", JSON.stringify(out, null, 1));
