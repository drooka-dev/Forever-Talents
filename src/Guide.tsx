import { useState } from "react";
import { GameClass, GuideBuild, Guides, Mode, TalentRef, iconUrl, openLink } from "./api";
import { useI18n } from "./i18n";
import { MODES, SPEC_TAGS, VARIANTS } from "./guideTexts";

interface Props {
  guides: Guides;
  gameClass: GameClass;
  onLoad: (build: GuideBuild) => void;
  onCopy: (build: GuideBuild) => void;
}

const MODE_ORDER: Mode[] = ["pve", "pvp", "pex"];
const SHORT = 110;

// Première phrase de l'effet, pour une ligne lisible d'un coup d'œil.
function short(text: string) {
  const first = text.split(/(?<=[.!?])\s/)[0].replace(/\s+/g, " ").trim();
  return first.length > SHORT ? `${first.slice(0, SHORT - 1).trimEnd()}…` : first;
}

export function Guide({ guides, gameClass, onLoad, onCopy }: Props) {
  const { t, loc } = useI18n();
  const [mode, setMode] = useState<Mode>("pve");
  const builds = guides.builds.filter((b) => b.classId === gameClass.id && b.mode === mode);

  return (
    <div className="guide">
      <div className="mode-tabs" role="tablist">
        {MODE_ORDER.map((m) => (
          <button key={m} role="tab" aria-selected={m === mode} className={m === mode ? "active" : "ghost"} onClick={() => setMode(m)}>
            <strong>{MODES[m].label}</strong>
            <small>{loc(MODES[m].title)}</small>
          </button>
        ))}
      </div>
      <p className="mode-intro">{loc(MODES[mode].intro)}</p>

      <div className="guide-cards">
        {builds.map((b) => (
          <BuildCard key={b.id} build={b} gameClass={gameClass} onLoad={() => onLoad(b)} onCopy={() => onCopy(b)} />
        ))}
      </div>

      <footer className="guide-sources">
        {t.sourceBuilds} <a onClick={() => openLink(guides.source.url)}>{guides.source.name}</a> · {t.sourceTexts}
      </footer>
    </div>
  );
}

function BuildCard({ build, gameClass, onLoad, onCopy }: { build: GuideBuild; gameClass: GameClass; onLoad: () => void; onCopy: () => void }) {
  const { t, loc } = useI18n();
  const tree = gameClass.trees[build.tree];
  const total = build.points.reduce((a, b) => a + b, 0);
  const changes = [...build.added.map((r) => ({ r, sign: "+" })), ...build.removed.map((r) => ({ r, sign: "−" }))];

  return (
    <article className="guide-card">
      <header>
        <img src={iconUrl(tree.icon)} alt="" />
        <div>
          <h3>{loc(tree.name)}</h3>
          <span className="spec-tag">{build.variant ? loc(VARIANTS[build.variant]) : loc(SPEC_TAGS[gameClass.id][build.tree])}</span>
        </div>
        <div className="split-box" title={gameClass.trees.map((tr, i) => `${loc(tr.name)} ${build.points[i]}`).join(" · ")}>
          <span className="split">{build.points.join(" / ")}</span>
          <div className="split-bar">
            {build.points.map((p, i) => (
              <div key={i} className={i === build.tree ? "main" : ""} style={{ flex: p }} />
            ))}
            {total < 51 && <div className="free" style={{ flex: 51 - total }} />}
          </div>
        </div>
      </header>

      <ul className="key-talents" aria-label={t.keyTalents}>
        {build.keyTalents.map((r) => (
          <KeyTalent key={`${r.tree}-${r.index}`} talentRef={r} gameClass={gameClass} />
        ))}
      </ul>

      {changes.length > 0 && (
        <div className="changes">
          <span>{t.vsPve}</span>
          {changes.map(({ r, sign }) => {
            const talent = gameClass.trees[r.tree].talents[r.index];
            return (
              <span key={`${sign}${r.tree}-${r.index}`} className={`chip ${sign === "+" ? "plus" : "minus"}`} title={short(loc(talent.ranks)[talent.maxRank - 1])}>
                <img src={iconUrl(talent.icon)} alt="" />
                {sign} {loc(talent.name)}
              </span>
            );
          })}
        </div>
      )}

      <footer>
        <button onClick={onLoad}>{t.load}</button>
        <button className="ghost" onClick={onCopy}>
          {t.copyLink}
        </button>
        <button className="ghost" onClick={() => openLink(build.source)} title={build.section ?? undefined}>
          Wowhead ↗
        </button>
      </footer>
    </article>
  );
}

function KeyTalent({ talentRef, gameClass }: { talentRef: TalentRef; gameClass: GameClass }) {
  const { loc } = useI18n();
  const talent = gameClass.trees[talentRef.tree].talents[talentRef.index];
  return (
    <li>
      <img src={iconUrl(talent.icon)} alt="" />
      <div>
        <strong>{loc(talent.name)}</strong>
        <span className="rank-badge">
          {talentRef.rank}/{talent.maxRank}
        </span>
        <p>{short(loc(talent.ranks)[talentRef.rank - 1])}</p>
      </div>
    </li>
  );
}
