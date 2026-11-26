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
- `src/` : interface React (`App.tsx`, `TalentTree.tsx`).
- `src/data/talents.json` : données des 9 classes extraites du site (version indiquée dans le fichier), embarquées dans le binaire.
- `core/src/guides.rs` : onglet Guide. Valide chaque build recommandé avec les règles de `talents.rs` et calcule son analyse (talents clés et leurs gains, écarts avec le build Raid de la même spécialisation, choix peu courants).
- `src/data/guides.json` : 108 builds (9 classes × 3 spécialisations × Leveling/Donjons/Raids/PvP) de [wowforever.gg](https://wowforever.gg/en/builds/) et taux de choix de la communauté de wowforevertalent.com. Régénéré par `node scripts/import-guides.mjs` à partir des instantanés de `scripts/raw/`.
- `src/guideTexts.ts` : textes du guide (intention de chaque mode, lecture de chaque build).

Utilisation : clic gauche pour ajouter un rang, clic droit pour le retirer.
