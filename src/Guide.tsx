import { useState } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { GameClass, GuideBuild, Guides, Pick, iconUrl } from "./api";
import { MODES, Mode, SPECS } from "./guideTexts";

interface Props {
  guides: Guides;
  gameClass: GameClass;
  onLoad: (build: GuideBuild) => void;
  onCopy: (link: string) => void;
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

export function Guide({ guides, gameClass, onLoad, onCopy }: Props) {
  const [mode, setMode] = useState<Mode>("pve");
  const guide = guides.classes[gameClass.id];
  const builds = guide.builds.filter((b) => b.mode === mode);
  const { sources } = guides;

  return (
    <div className="guide">
      <div className="mode-tabs" role="tablist">
        {(Object.keys(MODES) as Mode[]).map((m) => (
          <button
            key={m}
            role="tab"
            aria-selected={m === mode}
            className={m === mode ? "active" : "ghost"}
            onClick={() => setMode(m)}
          >
            <strong>{MODES[m].label}</strong>
            <small>{MODES[m].title}</small>
          </button>
        ))}
      </div>

      <p className="mode-intro">{MODES[mode].intro}</p>

      <div className="community">
        <span>
          Répartition des points dans {guide.popularity.builds.toLocaleString("fr-FR")} builds de la communauté
        </span>
        <div className="community-bar">
          {gameClass.trees.map((t, i) => (
            <div key={t.id} style={{ flex: guide.popularity.spec[i] }} title={`${t.name} : ${guide.popularity.spec[i]} %`}>
              {t.name} {guide.popularity.spec[i]} %
            </div>
          ))}
        </div>
      </div>

      <div className="guide-cards">
        {builds.map((b) => (
          <BuildCard
            key={b.id}
            build={b}
            gameClass={gameClass}
            text={SPECS[gameClass.id][b.tree]}
            mode={mode}
            onLoad={() => onLoad(b)}
            onCopy={() => onCopy(b.link)}
          />
        ))}
      </div>

      <footer className="guide-sources">
        Builds : <a onClick={() => openUrl(sources.builds.url)}>{sources.builds.name}</a> (mise à jour du{" "}
        {formatDate(sources.builds.updatedAt)}) · Popularité :{" "}
        <a onClick={() => openUrl(sources.popularity.url)}>{sources.popularity.name}</a> (
        {formatDate(sources.popularity.updatedAt)}) · Analyse calculée par l'application à partir du texte des
        talents.
      </footer>
    </div>
  );
}

function BuildCard(props: {
  build: GuideBuild;
  gameClass: GameClass;
  text: { role: string } & Record<Mode, string>;
  mode: Mode;
  onLoad: () => void;
  onCopy: () => void;
}) {
  const { build, gameClass, text, mode, onLoad, onCopy } = props;
  return (
    <article className="guide-card">
      <header>
        <img src={iconUrl(gameClass.trees[build.tree].icon)} alt="" />
        <div>
          <h3>{build.specName}</h3>
          <span className="context">{build.context}</span>
        </div>
        <span className="split">{build.points.join(" / ")}</span>
      </header>

      <p className="role">{text.role}</p>
      <p>{text[mode]}</p>
      {build.note && <p className="note">⚠ {build.note}</p>}
      {build.error && <p className="note">Build invalide ici : {build.error}</p>}

      <h4>Talents clés et ce qu'ils apportent</h4>
      <ul className="picks">
        {build.highlights.map((p) => (
          <PickRow key={`${p.tree}-${p.index}`} pick={p} />
        ))}
      </ul>

      {build.reference && (build.added.length > 0 || build.removed.length > 0) && (
        <>
          <h4>Différences avec le build {build.reference}</h4>
          <div className="diff">
            <ul className="picks">
              {build.added.map((p) => (
                <PickRow key={`a-${p.tree}-${p.index}`} pick={p} />
              ))}
            </ul>
            <ul className="picks removed">
              {build.removed.map((p) => (
                <PickRow key={`r-${p.tree}-${p.index}`} pick={p} />
              ))}
            </ul>
          </div>
        </>
      )}

      {build.rarePicks.length > 0 && (
        <p className="rare">
          <strong>Choix peu courants</strong> (pris par moins de 20 % des joueurs) :{" "}
          {build.rarePicks.map((p) => `${p.name} (${p.pickRate} %)`).join(", ")}
        </p>
      )}

      <footer>
        <button onClick={onLoad}>Charger dans le calculateur</button>
        <button className="ghost" onClick={onCopy}>
          Copier le lien
        </button>
        <button className="ghost" onClick={() => openUrl(build.source)}>
          Source ↗
        </button>
      </footer>
    </article>
  );
}

function PickRow({ pick }: { pick: Pick }) {
  const from = pick.rank - pick.delta;
  const badge = pick.delta !== 0 ? `${from}→${pick.rank}` : `${pick.rank}/${pick.maxRank}`;
  return (
    <li>
      <img src={iconUrl(pick.icon)} alt="" />
      <div>
        <div className="pick-head">
          <strong>{pick.name}</strong>
          <span className={`badge ${pick.delta > 0 ? "plus" : pick.delta < 0 ? "minus" : ""}`}>{badge}</span>
          {pick.pickRate !== null && <span className="rate">{pick.pickRate} % des joueurs</span>}
        </div>
        <p>{pick.gain}</p>
      </div>
    </li>
  );
}
