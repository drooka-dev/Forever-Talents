import { useEffect, useRef, useState } from "react";
import { api, Build, GuideBuild, Guides, TalentData, iconUrl, openLink } from "./api";
import { TalentTree } from "./TalentTree";
import { Guide } from "./Guide";

const LEVELS = Array.from({ length: 51 }, (_, i) => 60 - i);
const LANGS = ["fr", "en", "de", "es"];

export default function App() {
  const [data, setData] = useState<TalentData | null>(null);
  const [guides, setGuides] = useState<Guides | null>(null);
  const [view, setView] = useState<"calculator" | "guide">("calculator");
  const [classId, setClassId] = useState("hunter");
  const [builds, setBuilds] = useState<Record<string, Build>>({});
  const [lang, setLang] = useState("fr");
  const [link, setLink] = useState("");
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  const [importText, setImportText] = useState("");
  // Sur écran tactile, pas de clic droit : un bouton bascule entre ajout et retrait.
  const [removeMode, setRemoveMode] = useState(false);
  const toastTimer = useRef<number>(undefined);

  const notify = (text: string, error = false) => {
    setToast({ text, error });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    api.getData().then(setData).catch((e) => notify(String(e), true));
    api.getGuides().then(setGuides).catch((e) => notify(String(e), true));
  }, []);

  const build = builds[classId];

  // Crée un build vide la première fois qu'on ouvre une classe.
  useEffect(() => {
    if (data && !build) {
      api.emptyBuild(classId, 60).then((b) => setBuilds((all) => ({ ...all, [classId]: b })));
    }
  }, [data, classId, build]);

  useEffect(() => {
    if (build) api.shareLink(build, lang).then(setLink);
  }, [build, lang]);

  if (!data || !build) return <div className="loading">Chargement…</div>;

  const gameClass = data.classes.find((c) => c.id === classId)!;
  const spent = build.ranks.flat().reduce((a, b) => a + b, 0);
  const available = build.level - 9;
  const update = (b: Build) => setBuilds((all) => ({ ...all, [b.classId]: b }));

  const change = async (tree: number, talent: number, delta: number) => {
    try {
      update(await api.changeRank(build, tree, talent, removeMode ? -delta : delta));
    } catch (e) {
      notify(String(e), true);
    }
  };

  const resetTree = (tree: number) =>
    update({ ...build, ranks: build.ranks.map((r, i) => (i === tree ? r.map(() => 0) : r)) });

  const copy = async (text = link) => {
    await navigator.clipboard.writeText(text);
    notify("Lien copié dans le presse-papiers");
  };

  const loadGuide = (g: GuideBuild) => {
    update({ classId, level: 60, ranks: g.ranks });
    setView("calculator");
    notify(`Build ${g.specName} · ${g.context} chargé`);
  };

  const doImport = async () => {
    try {
      const b = await api.importLink(importText);
      update(b);
      setClassId(b.classId);
      setImportText("");
      notify("Build importé");
    } catch (e) {
      notify(String(e), true);
    }
  };

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">W</span>
          <div>
            <strong>Talents</strong>
            <small>WoW Forever</small>
          </div>
        </div>
        <nav>
          {data.classes.map((c) => {
            const b = builds[c.id];
            const n = b ? b.ranks.flat().reduce((x, y) => x + y, 0) : 0;
            return (
              <button
                key={c.id}
                className={`class-btn class-${c.id} ${c.id === classId ? "active" : ""}`}
                onClick={() => setClassId(c.id)}
              >
                <img src={iconUrl(c.icon)} alt="" />
                <span>{c.name}</span>
                {n > 0 && <em>{n}</em>}
              </button>
            );
          })}
        </nav>
        <footer>Données {data.version}</footer>
      </aside>

      <main className={`content class-${classId}`}>
        <div className="view-tabs" role="tablist">
          <button role="tab" aria-selected={view === "calculator"} className={view === "calculator" ? "active" : ""} onClick={() => setView("calculator")}>
            Calculateur
          </button>
          <button role="tab" aria-selected={view === "guide"} className={view === "guide" ? "active" : ""} onClick={() => setView("guide")}>
            Guide
          </button>
        </div>

        {view === "guide" ? (
          guides ? (
            <>
              <h1 className="guide-title">Builds recommandés · {gameClass.name}</h1>
              <Guide guides={guides} gameClass={gameClass} onLoad={loadGuide} onCopy={copy} />
            </>
          ) : (
            <div className="loading">Chargement du guide…</div>
          )
        ) : (
        <>
        <header className="topbar">
          <div className="title">
            <h1>{gameClass.name}</h1>
            <div className="split">
              {gameClass.trees.map((t, i) => (
                <span key={t.id}>
                  {i > 0 && " / "}
                  {build.ranks[i].reduce((a, b) => a + b, 0)}
                </span>
              ))}
            </div>
          </div>
          <div className="stats">
            <div className="touch-mode" role="group" aria-label="Action au toucher">
              <button className={removeMode ? "ghost" : ""} onClick={() => setRemoveMode(false)}>
                + Ajouter
              </button>
              <button className={removeMode ? "danger-on" : "ghost"} onClick={() => setRemoveMode(true)}>
                − Retirer
              </button>
            </div>
            <label>
              Niveau
              <select
                value={build.level}
                onChange={(e) => update({ ...build, level: Number(e.target.value) })}
              >
                {LEVELS.filter((l) => l - 9 >= spent).map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
            <div className="points">
              <strong>{available - spent}</strong>
              <span>points restants</span>
            </div>
            <div className="progress">
              <div style={{ width: `${(spent / available) * 100}%` }} />
            </div>
          </div>
        </header>

        <div className="trees">
          {gameClass.trees.map((t, i) => (
            <TalentTree
              key={t.id}
              tree={t}
              ranks={build.ranks[i]}
              pointsLeft={available - spent}
              onChange={(talent, delta) => change(i, talent, delta)}
              onReset={() => resetTree(i)}
            />
          ))}
        </div>

        <section className="share">
          <div className="share-row">
            <select value={lang} onChange={(e) => setLang(e.target.value)} title="Langue du site">
              {LANGS.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
            <input readOnly value={link} onFocus={(e) => e.target.select()} />
            <button onClick={() => copy()}>Copier le lien</button>
            <button className="ghost" onClick={() => openLink(link)}>
              Ouvrir sur le site ↗
            </button>
            <button className="ghost danger" onClick={() => update({ ...build, ranks: build.ranks.map((r) => r.map(() => 0)) })}>
              Tout réinitialiser
            </button>
          </div>
          <div className="share-row">
            <input
              placeholder="Coller un lien wowforevertalent.com pour l'importer…"
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && doImport()}
            />
            <button className="ghost" onClick={doImport} disabled={!importText.trim()}>
              Importer
            </button>
          </div>
        </section>
        </>
        )}
      </main>

      {toast && <div className={`toast ${toast.error ? "error" : ""}`}>{toast.text}</div>}
    </div>
  );
}
