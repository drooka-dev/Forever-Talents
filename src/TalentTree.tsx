import { useState } from "react";
import { Tree, Talent, iconUrl, backgroundUrl } from "./api";

const CELL = 68;
const ICON = 46;
const PAD = 18;

interface Props {
  tree: Tree;
  ranks: number[];
  pointsLeft: number;
  onChange: (talentIndex: number, delta: number) => void;
  onReset: () => void;
}

const center = (t: Talent) => ({
  x: PAD + (t.col - 1) * CELL + ICON / 2,
  y: PAD + (t.row - 1) * CELL + ICON / 2,
});

export function TalentTree({ tree, ranks, pointsLeft, onChange, onReset }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const spent = ranks.reduce((a, b) => a + b, 0);
  const rows = Math.max(...tree.talents.map((t) => t.row));
  const byId = new Map(tree.talents.map((t, i) => [t.id, i]));

  const pointsAbove = (row: number) =>
    tree.talents.reduce((sum, t, i) => (t.row < row ? sum + ranks[i] : sum), 0);

  // Uniquement pour l'affichage : Rust reste l'arbitre des règles.
  const isUnlocked = (t: Talent) => {
    if (pointsAbove(t.row) < (t.row - 1) * 5) return false;
    if (!t.prerequisite) return true;
    const p = byId.get(t.prerequisite);
    return p === undefined || ranks[p] >= tree.talents[p].maxRank;
  };

  const width = PAD * 2 + 3 * CELL + ICON;
  const height = PAD * 2 + (rows - 1) * CELL + ICON;

  return (
    <section className="tree">
      <header className="tree-header">
        <img src={iconUrl(tree.icon)} alt="" />
        <h2>{tree.name}</h2>
        <span className="tree-points">{spent}</span>
        <button className="ghost small" onClick={onReset} disabled={spent === 0} title="Réinitialiser cet arbre">
          ↺
        </button>
      </header>
      <div className="tree-body" style={{ width, height, backgroundImage: `url(${backgroundUrl(tree.background)})` }}>
        <svg className="arrows" width={width} height={height}>
          {tree.talents.map((t) => {
            const p = t.prerequisite ? byId.get(t.prerequisite) : undefined;
            if (p === undefined) return null;
            const a = center(tree.talents[p]);
            const b = center(t);
            const lit = isUnlocked(t);
            return (
              <line key={t.id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={lit ? "arrow lit" : "arrow"} />
            );
          })}
        </svg>
        {tree.talents.map((t, i) => {
          const rank = ranks[i];
          const unlocked = isUnlocked(t);
          const state =
            rank === t.maxRank ? "maxed" : rank > 0 ? "partial" : unlocked && pointsLeft > 0 ? "available" : "locked";
          const { x, y } = center(t);
          return (
            <button
              key={t.id}
              className={`talent ${state}`}
              style={{ left: x - ICON / 2, top: y - ICON / 2 }}
              onClick={() => onChange(i, 1)}
              onContextMenu={(e) => {
                e.preventDefault();
                onChange(i, -1);
              }}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            >
              <img src={iconUrl(t.icon)} alt={t.name} draggable={false} />
              <span className="rank">
                {rank}/{t.maxRank}
              </span>
            </button>
          );
        })}
        {hover !== null && (
          <TalentTooltip
            talent={tree.talents[hover]}
            rank={ranks[hover]}
            prerequisite={tree.talents.find((t) => t.id === tree.talents[hover].prerequisite)}
            treeName={tree.name}
            unlocked={isUnlocked(tree.talents[hover])}
            above={center(tree.talents[hover]).y > height / 2}
          />
        )}
      </div>
    </section>
  );
}

function TalentTooltip(props: {
  talent: Talent;
  rank: number;
  prerequisite?: Talent;
  treeName: string;
  unlocked: boolean;
  above: boolean;
}) {
  const { talent, rank, prerequisite, treeName, unlocked, above } = props;
  const current = rank > 0 ? talent.ranks[rank - 1] : null;
  const next = rank < talent.maxRank ? talent.ranks[rank] : null;
  return (
    <div className={`tooltip ${above ? "above" : "below"}`}>
      <div className="tt-title">{talent.name}</div>
      <div className="tt-rank">
        Rang {rank}/{talent.maxRank}
      </div>
      {!unlocked && (
        <div className="tt-req">
          {prerequisite && <div>Nécessite {prerequisite.maxRank} point(s) dans {prerequisite.name}</div>}
          {talent.row > 1 && (
            <div>
              Nécessite {(talent.row - 1) * 5} points dans {treeName}
            </div>
          )}
        </div>
      )}
      {talent.cost && <div className="tt-cost">{talent.cost}</div>}
      {current && <p>{current}</p>}
      {next && (
        <>
          {current && <div className="tt-next">Rang suivant :</div>}
          <p className={current ? "muted" : ""}>{next}</p>
        </>
      )}
      <div className="tt-hint mouse-only">Clic gauche : ajouter · Clic droit : retirer</div>
      <div className="tt-hint touch-only">Touchez pour ajouter, ou passez en mode « Retirer »</div>
    </div>
  );
}
