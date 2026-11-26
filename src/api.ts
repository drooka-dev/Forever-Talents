import { invoke } from "@tauri-apps/api/core";

export interface Talent {
  id: string;
  name: string;
  row: number;
  col: number;
  maxRank: number;
  icon: string;
  prerequisite: string | null;
  cost: string | null;
  ranks: string[];
}

export interface Tree {
  id: string;
  name: string;
  icon: string;
  background: number;
  talents: Talent[];
}

export interface GameClass {
  id: string;
  name: string;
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

export interface Pick {
  tree: number;
  index: number;
  name: string;
  icon: string;
  rank: number;
  maxRank: number;
  delta: number;
  gain: string;
  pickRate: number | null;
}

export interface GuideBuild {
  id: string;
  mode: "pvp" | "pve" | "pex";
  context: string;
  tree: number;
  specName: string;
  ranks: number[][];
  points: number[];
  source: string;
  note: string | null;
  link: string;
  error: string | null;
  highlights: Pick[];
  reference: string | null;
  added: Pick[];
  removed: Pick[];
  rarePicks: Pick[];
}

export interface Source {
  name: string;
  url: string;
  updatedAt: string;
}

export interface Guides {
  sources: { builds: Source; popularity: Source };
  classes: Record<
    string,
    { popularity: { builds: number; spec: number[]; pickRates: number[][] }; builds: GuideBuild[] }
  >;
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
