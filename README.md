# Forever Talents

Calculateur de talents WoW Forever en local (Tauri 2 + Rust + React), qui génère des liens de partage compatibles avec [wowforevertalent.com](https://wowforevertalent.com).

## Lancer

```bash
npm install
npm run tauri dev
```

Exécutable + installeur : `npm run tauri build` (sortie dans `src-tauri/target/release/bundle`).

Tests Rust : `cd core && cargo test`

## Version web

Publiée sur https://drooka-dev.github.io/Forever-Talents/ par `.github/workflows/pages.yml` à chaque push sur `main`.
Le cœur Rust (`core/`) y est compilé en WebAssembly : mêmes règles et même analyse que l'app de bureau.

En local : `npm run dev` (nécessite `rustup target add wasm32-unknown-unknown` et `cargo install wasm-pack`), puis ouvrir http://localhost:1420.

## Organisation

- `core/` : crate `forever-core` partagée. Les règles et les guides (`talents.rs`, `guides.rs`) sont utilisés par l'app Tauri, et compilés en WASM avec la feature `wasm` (`wasm.rs`) pour le navigateur. `src/api.ts` choisit Tauri ou WASM selon l'environnement.
- `core/src/talents.rs` : règles des arbres (seuils de 5 points par ligne, prérequis, budget par niveau) et encodage/décodage du lien `#b=1~version~classe~niveau~arbre1-arbre2-arbre3`.
- `src-tauri/src/lib.rs` : commandes Tauri appelées par le front (elles délèguent à `core`).
- `src/` : interface React (`App.tsx`, `TalentTree.tsx`, `Guide.tsx`), en français et en anglais (`i18n.ts`). La langue suit le navigateur, et le choix FR/EN est mémorisé.
- `src/data/talents.json` : talents des 9 classes en français et en anglais. Structure, ordre et version du lien de [wowforevertalent.com](https://wowforevertalent.com) ; noms et descriptions de [Wowhead Forever](https://www.wowhead.com/forever/talent-calc) quand le site ne les traduit pas. Régénéré par `node scripts/import-talents.mjs`.
- `core/src/guides.rs` : onglet Guide. Pour chaque spécialisation et chaque mode (PvE, PvP, PEX), garde le build principal de la section Wowhead qui respecte les règles, puis calcule ses 3 talents clés et ses écarts avec le build PvE.
- `src/data/guides.json` : builds des guides de classe [Wowhead Forever](https://www.wowhead.com/forever/guides/classes), dans l'ordre des pages. Régénéré par `node scripts/import-guides.mjs`.
- `core/src/macros.rs` : générateur de macros de l'onglet Macros (`src/MacroBuilder.tsx`). Transforme les choix (sorts, cible, touche de modification, combat, mode priorité / à la suite / séquence, options) en texte de macro dans la langue du client, et signale les problèmes (plus de 255 caractères, sort qui ne partira jamais…). Les sorts proposés viennent de `src/data/spells.json`.
- `src/data/macros.json` : onglet Macros (47 macros, 4 à 6 par classe), en français et en anglais. Écrites dans `scripts/macros-source.mjs` à partir des guides de macros de Wowhead Classic, plus quelques modèles courants ; `node scripts/build-macros.mjs` vérifie que chaque sort existe dans WoW Forever, le traduit pour le client français et contrôle la limite de 255 caractères. Les noms, icônes et sorts lançables viennent de `node scripts/fetch-spell-names.mjs` (infobulles Wowhead Forever), puis `build-macros.mjs` produit aussi `src/data/spells.json`.
- `scripts/raw/` : instantanés des sources (wowforevertalent.com, données, builds, macros et noms de sorts Wowhead) utilisés par ces scripts.
- `src/guideTexts.ts` : textes courts du guide (une ligne par mode, rôle de chaque spécialisation).

Utilisation : clic gauche pour ajouter un rang, clic droit pour le retirer.
