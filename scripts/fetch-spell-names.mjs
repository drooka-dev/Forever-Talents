// Récupère le nom anglais et français des sorts de chaque classe sur Wowhead Forever,
// pour vérifier les macros et les traduire (le client français attend les noms français).
// Entrée : scripts/raw/wowhead-ability-ids.json (sorts appris chez les maîtres, par classe)
//          + quelques sorts de familiers et de démons, absents de cette liste.
// Sortie : scripts/raw/wowhead-spell-names.json { classe: { "Nom anglais": "Nom français" } }
// Usage : node scripts/fetch-spell-names.mjs
import { readFileSync, writeFileSync } from "node:fs";

const ids = JSON.parse(readFileSync("scripts/raw/wowhead-ability-ids.json", "utf8"));
const EXTRA = {
  hunter: [2649, 7371, 23099], // Grondement, Charge et Course du familier
  warlock: [2947, 7812, 19244, 6358], // Bouclier de feu, Sacrifice, Verrou magique, Séduction
};
const CONCURRENCY = 4;

async function name(id, lang) {
  const path = lang === "fr" ? "forever/fr/tooltip/spell" : "forever/tooltip/spell";
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(`https://nether.wowhead.com/${path}/${id}`, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (res.ok) return (await res.json()).name ?? null;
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
for (const [cls, list] of Object.entries(ids)) {
  const all = [...list, ...(EXTRA[cls] ?? [])];
  const en = await pool(all, (id) => name(id, "en"));
  // Un seul appel en français par sort : les rangs d'un même sort partagent le nom.
  const firstId = new Map();
  all.forEach((id, i) => en[i] && !firstId.has(en[i]) && firstId.set(en[i], id));
  const names = [...firstId.keys()];
  const fr = await pool(names, (n) => name(firstId.get(n), "fr"));
  out[cls] = Object.fromEntries(names.map((n, i) => [n, fr[i] ?? n]));
  console.log(`${cls} : ${names.length} sorts`);
}
writeFileSync("scripts/raw/wowhead-spell-names.json", JSON.stringify(out, null, 1));
