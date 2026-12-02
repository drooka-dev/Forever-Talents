import { useEffect, useMemo, useRef, useState } from "react";
import { api, Build, GuideBuild, Guides, TalentData, iconUrl, openLink } from "./api";
import { TalentTree } from "./TalentTree";
import { Guide } from "./Guide";
import { Macros } from "./Macros";
import { I18nContext, Lang, formatError, initialLang, makeI18n, saveLang } from "./i18n";
import { MODES, VARIANTS } from "./guideTexts";

const LEVELS = Array.from({ length: 51 }, (_, i) => 60 - i);

export default function App() {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const [data, setData] = useState<TalentData | null>(null);
  const [guides, setGuides] = useState<Guides | null>(null);
  const [view, setView] = useState<"calculator" | "guide" | "macros">("calculator");
  const [classId, setClassId] = useState("hunter");
  const [builds, setBuilds] = useState<Record<string, Build>>({});
  const [link, setLink] = useState("");
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  const [importText, setImportText] = useState("");
  // Sur écran tactile, pas de clic droit : un bouton bascule entre ajout et retrait.
  const [removeMode, setRemoveMode] = useState(false);
  const toastTimer = useRef<number>(undefined);

  const i18n = useMemo(
    () =>
      makeI18n(lang, (next) => {
        saveLang(next);
        setLangState(next);
      }),
    [lang],
  );
  const { t, loc } = i18n;

  const notify = (text: string, error = false) => {
    setToast({ text, error });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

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

  // Le lien ouvre wowforevertalent.com dans la langue de l'interface.
  useEffect(() => {
    if (build) api.shareLink(build, lang).then(setLink);
  }, [build, lang]);

  if (!data || !build) return <div className="loading">{t.loading}</div>;

  const gameClass = data.classes.find((c) => c.id === classId)!;
  const spent = build.ranks.flat().reduce((a, b) => a + b, 0);
  const available = build.level - 9;
  const update = (b: Build) => setBuilds((all) => ({ ...all, [b.classId]: b }));
  const fail = (e: unknown) => notify(formatError(e, i18n, gameClass), true);

  const change = async (tree: number, talent: number, delta: number) => {
    try {
      update(await api.changeRank(build, tree, talent, removeMode ? -delta : delta));
    } catch (e) {
      fail(e);
    }
  };

  const resetTree = (tree: number) =>
    update({ ...build, ranks: build.ranks.map((r, i) => (i === tree ? r.map(() => 0) : r)) });

  const copy = async (text: string, message: string = t.copied) => {
    await navigator.clipboard.writeText(text);
    notify(message);
  };

  const guideName = (g: GuideBuild) =>
    `${loc(gameClass.trees[g.tree].name)} ${MODES[g.mode].label}${g.variant ? ` (${loc(VARIANTS[g.variant])})` : ""}`;

  const loadGuide = (g: GuideBuild) => {
    update({ classId, level: 60, ranks: g.ranks });
    setView("calculator");
    notify(t.loaded(guideName(g)));
  };

  const copyGuide = async (g: GuideBuild) => {
    try {
      copy(await api.shareLink({ classId, level: 60, ranks: g.ranks }, lang));
    } catch (e) {
      fail(e);
    }
  };

  const doImport = async () => {
    try {
      const b = await api.importLink(importText);
      update(b);
      setClassId(b.classId);
      setImportText("");
      notify(t.imported);
    } catch (e) {
      fail(e);
    }
  };

  return (
    <I18nContext.Provider value={i18n}>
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
                  <span>{loc(c.name)}</span>
                  {n > 0 && <em>{n}</em>}
                </button>
              );
            })}
          </nav>
          <footer>
            {t.data} {data.version}
          </footer>
        </aside>

        <main className={`content class-${classId}`}>
          <div className="toolbar">
            <div className="view-tabs" role="tablist">
              <button role="tab" aria-selected={view === "calculator"} className={view === "calculator" ? "active" : ""} onClick={() => setView("calculator")}>
                {t.calculator}
              </button>
              <button role="tab" aria-selected={view === "guide"} className={view === "guide" ? "active" : ""} onClick={() => setView("guide")}>
                {t.guide}
              </button>
              <button role="tab" aria-selected={view === "macros"} className={view === "macros" ? "active" : ""} onClick={() => setView("macros")}>
                {t.macros}
              </button>
            </div>
            <div className="lang-switch" role="group" aria-label={t.language}>
              {(["fr", "en"] as Lang[]).map((l) => (
                <button key={l} className={l === lang ? "active" : ""} aria-pressed={l === lang} onClick={() => i18n.setLang(l)}>
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {view === "macros" ? (
            <>
              <h1 className="guide-title">{t.macrosTitle(loc(gameClass.name))}</h1>
              <Macros gameClass={gameClass} onCopy={(code) => copy(code, t.macroCopied)} />
            </>
          ) : view === "guide" ? (
            guides ? (
              <>
                <h1 className="guide-title">{t.guideTitle(loc(gameClass.name))}</h1>
                <Guide guides={guides} gameClass={gameClass} onLoad={loadGuide} onCopy={copyGuide} />
              </>
            ) : (
              <div className="loading">{t.loading}</div>
            )
          ) : (
            <>
              <header className="topbar">
                <div className="title">
                  <h1>{loc(gameClass.name)}</h1>
                  <div className="split">
                    {gameClass.trees.map((tree, i) => (
                      <span key={tree.id}>
                        {i > 0 && " / "}
                        {build.ranks[i].reduce((a, b) => a + b, 0)}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="stats">
                  <div className="touch-mode" role="group" aria-label={t.touchAction}>
                    <button className={removeMode ? "ghost" : ""} onClick={() => setRemoveMode(false)}>
                      {t.add}
                    </button>
                    <button className={removeMode ? "danger-on" : "ghost"} onClick={() => setRemoveMode(true)}>
                      {t.remove}
                    </button>
                  </div>
                  <label>
                    {t.level}
                    <select value={build.level} onChange={(e) => update({ ...build, level: Number(e.target.value) })}>
                      {LEVELS.filter((l) => l - 9 >= spent).map((l) => (
                        <option key={l}>{l}</option>
                      ))}
                    </select>
                  </label>
                  <div className="points">
                    <strong>{available - spent}</strong>
                    <span>{t.pointsLeft}</span>
                  </div>
                  <div className="progress">
                    <div style={{ width: `${(spent / available) * 100}%` }} />
                  </div>
                </div>
              </header>

              <div className="trees">
                {gameClass.trees.map((tree, i) => (
                  <TalentTree
                    key={tree.id}
                    tree={tree}
                    ranks={build.ranks[i]}
                    pointsLeft={available - spent}
                    onChange={(talent, delta) => change(i, talent, delta)}
                    onReset={() => resetTree(i)}
                  />
                ))}
              </div>

              <section className="share">
                <div className="share-row">
                  <input readOnly value={link} onFocus={(e) => e.target.select()} />
                  <button onClick={() => copy(link)}>{t.copyLink}</button>
                  <button className="ghost" onClick={() => openLink(link)}>
                    {t.openSite}
                  </button>
                  <button className="ghost danger" onClick={() => update({ ...build, ranks: build.ranks.map((r) => r.map(() => 0)) })}>
                    {t.resetAll}
                  </button>
                </div>
                <div className="share-row">
                  <input
                    placeholder={t.importPlaceholder}
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && doImport()}
                  />
                  <button className="ghost" onClick={doImport} disabled={!importText.trim()}>
                    {t.import}
                  </button>
                </div>
              </section>
            </>
          )}
        </main>

        {toast && <div className={`toast ${toast.error ? "error" : ""}`}>{toast.text}</div>}
      </div>
    </I18nContext.Provider>
  );
}
