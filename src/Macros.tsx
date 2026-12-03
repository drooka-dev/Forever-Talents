import { useState } from "react";
import macrosData from "./data/macros.json";
import { GameClass, openLink } from "./api";
import { Localized, useI18n } from "./i18n";
import { MacroBuilder } from "./MacroBuilder";

// Macros générées par scripts/build-macros.mjs (sorts vérifiés dans WoW Forever).
type Kind = "combat" | "control" | "healing" | "utility" | "pet";

interface Macro {
  id: string;
  kind: Kind;
  title: Localized<string>;
  text: Localized<string>;
  code: Localized<string>;
  source: string | null;
}

const MACROS = macrosData as Record<string, Macro[]>;

const KINDS: Record<Kind, Localized<string>> = {
  combat: { fr: "Combat", en: "Combat" },
  control: { fr: "Contrôle", en: "Control" },
  healing: { fr: "Soins", en: "Healing" },
  utility: { fr: "Utilitaire", en: "Utility" },
  pet: { fr: "Familier", en: "Pet" },
};

interface Props {
  gameClass: GameClass;
  onCopy: (code: string) => void;
}

export function Macros({ gameClass, onCopy }: Props) {
  const { t, loc } = useI18n();
  const [kind, setKind] = useState<Kind | null>(null);
  const all = MACROS[gameClass.id] ?? [];
  const kinds = (Object.keys(KINDS) as Kind[]).filter((k) => all.some((m) => m.kind === k));
  const shown = kind ? all.filter((m) => m.kind === kind) : all;

  return (
    <div className="macros">
      <p className="mode-intro">{t.macroHint}</p>
      <MacroBuilder key={gameClass.id} gameClass={gameClass} onCopy={onCopy} />
      <h2 className="section-title">{t.builder.ready}</h2>
      <div className="filters">
        <button className={kind === null ? "active" : "ghost"} onClick={() => setKind(null)}>
          {t.all}
        </button>
        {kinds.map((k) => (
          <button key={k} className={kind === k ? "active" : "ghost"} onClick={() => setKind(k)}>
            {loc(KINDS[k])}
          </button>
        ))}
      </div>

      <div className="macro-cards">
        {shown.map((m) => (
          <article key={m.id} className="macro-card">
            <header>
              <h3>{loc(m.title)}</h3>
              <span className={`kind kind-${m.kind}`}>{loc(KINDS[m.kind])}</span>
            </header>
            <p>{loc(m.text)}</p>
            <pre>{loc(m.code)}</pre>
            <footer>
              <button onClick={() => onCopy(loc(m.code))}>{t.copyMacro}</button>
              {m.source ? (
                <button className="ghost" onClick={() => openLink(m.source!)}>
                  Wowhead ↗
                </button>
              ) : (
                <span className="template">{t.template}</span>
              )}
            </footer>
          </article>
        ))}
      </div>
    </div>
  );
}
