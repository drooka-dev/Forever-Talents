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

// Toute la logique (règles, encodage du lien, analyse des guides) vit côté Rust.
export const api = {
  getData: () => invoke<TalentData>("get_data"),
  getGuides: () => invoke<Guides>("get_guides"),
  emptyBuild: (classId: string, level: number) => invoke<Build>("empty_build", { classId, level }),
  changeRank: (build: Build, tree: number, talent: number, delta: number) =>
    invoke<Build>("change_rank", { build, tree, talent, delta }),
  shareLink: (build: Build, lang: string) => invoke<string>("share_link", { build, lang }),
  importLink: (link: string) => invoke<Build>("import_link", { link }),
};

const ASSETS = "https://wowforevertalent.com/assets";
export const iconUrl = (icon: string) => `${ASSETS}/icons/${icon}.jpg`;
export const backgroundUrl = (bg: number) => `${ASSETS}/bg/${bg}.jpg`;
