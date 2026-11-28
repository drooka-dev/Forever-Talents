import { invoke } from "@tauri-apps/api/core";
import type { Localized } from "./i18n";

export interface Talent {
  id: string;
  name: Localized<string>;
  row: number;
  col: number;
  maxRank: number;
  icon: string;
  prerequisite: string | null;
  cost: Localized<string> | null;
  ranks: Localized<string[]>;
}

export interface Tree {
  id: string;
  name: Localized<string>;
  icon: string;
  background: number;
  talents: Talent[];
}

export interface GameClass {
  id: string;
  name: Localized<string>;
  icon: string;
  trees: Tree[];
}

export interface TalentData {
  version: string;
  classes: GameClass[];
}

export interface Build {
  classId: string;
  level: number;
  ranks: number[][];
}

/** Règle refusée par le cœur Rust ; l'interface la traduit (voir formatError). */
export type RuleError =
  | { code: "rowLocked"; tree: number; required: number }
  | { code: "prerequisite"; tree: number; talent: number; points: number }
  | { code: "dependent"; tree: number; talent: number }
  | { code: "unknownClass"; classId: string }
  | { code: "invalidLevel"; level: number }
  | { code: "invalidBuild" | "tooManyPoints" | "maxRank" | "noPointsLeft" | "nothingToRemove" | "neededBelow" | "invalidLink" };

export type Mode = "pve" | "pvp" | "pex";

export interface TalentRef {
  tree: number;
  index: number;
  rank: number;
  delta: number;
}

export interface GuideBuild {
  id: string;
  classId: string;
  tree: number;
  mode: Mode;
  variant: "bear" | "cat" | null;
  ranks: number[][];
  points: number[];
  source: string;
  section: string | null;
  keyTalents: TalentRef[];
  reference: string | null;
  added: TalentRef[];
  removed: TalentRef[];
}

export interface Guides {
  source: { name: string; url: string };
  builds: GuideBuild[];
  missing: string[];
}

// Toute la logique (règles, encodage du lien, analyse des guides) vit côté Rust :
// via les commandes Tauri dans l'app, via le même code compilé en WebAssembly dans le navigateur.
const isTauri = "__TAURI_INTERNALS__" in window;

const wasm = isTauri
  ? null
  : import("./wasm/forever_core.js").then(async (m) => {
      await m.default();
      return m;
    });

async function web<T>(call: (m: typeof import("./wasm/forever_core.js")) => T): Promise<T> {
  return call(await wasm!);
}

export const api = isTauri
  ? {
      getData: () => invoke<TalentData>("get_data"),
      getGuides: () => invoke<Guides>("get_guides"),
      emptyBuild: (classId: string, level: number) => invoke<Build>("empty_build", { classId, level }),
      changeRank: (build: Build, tree: number, talent: number, delta: number) =>
        invoke<Build>("change_rank", { build, tree, talent, delta }),
      shareLink: (build: Build, lang: string) => invoke<string>("share_link", { build, lang }),
      importLink: (link: string) => invoke<Build>("import_link", { link }),
    }
  : {
      getData: () => web<TalentData>((m) => m.getData()),
      getGuides: () => web<Guides>((m) => m.getGuides()),
      emptyBuild: (classId: string, level: number) => web<Build>((m) => m.emptyBuild(classId, level)),
      changeRank: (build: Build, tree: number, talent: number, delta: number) =>
        web<Build>((m) => m.changeRank(build, tree, talent, delta)),
      shareLink: (build: Build, lang: string) => web((m) => m.shareLink(build, lang)),
      importLink: (link: string) => web<Build>((m) => m.importLink(link)),
    };

export const openLink = (url: string) =>
  isTauri
    ? import("@tauri-apps/plugin-opener").then((m) => m.openUrl(url))
    : window.open(url, "_blank", "noopener");

const ASSETS = "https://wowforevertalent.com/assets";
export const iconUrl = (icon: string) => `${ASSETS}/icons/${icon}.jpg`;
export const backgroundUrl = (bg: number) => `${ASSETS}/bg/${bg}.jpg`;
