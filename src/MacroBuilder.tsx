import { useEffect, useMemo, useState } from "react";
import {
  api,
  GameClass,
  MacroIssue,
  MacroMode,
  MacroModifier,
  MacroOutput,
  MacroSpec,
  MacroTarget,
  Spell,
  SpellSlot,
  spellIconUrl,
} from "./api";
import { useI18n } from "./i18n";

// Le texte de la macro est produit par le cœur Rust (core/src/macros.rs) ;
// ce composant ne fait qu'assembler les choix.

const MODES: MacroMode[] = ["priority", "eachLine", "sequence"];
const TARGETS: MacroTarget[] = ["current", "mouseoverEnemy", "mouseoverAlly", "player", "cursor", "targetOfTarget"];
const MODIFIERS: MacroModifier[] = ["shift", "ctrl", "alt"];
const EXTRAS = ["dismount", "cancelForm", "stopCasting", "autoTarget", "startAttack", "petAttack"] as const;

const emptySpec = (classId: string): MacroSpec => ({
  classId,
  mode: "priority",
  tooltip: "auto",
  reset: { target: true, combat: false, seconds: null, stopAtEnd: true },
  extras: { dismount: false, cancelForm: false, stopCasting: false, autoTarget: false, startAttack: false, petAttack: false },
  spells: [],
});

export function MacroBuilder({ gameClass, onCopy }: { gameClass: GameClass; onCopy: (code: string) => void }) {
  const { t, lang } = useI18n();
  const b = t.builder;
  const [spells, setSpells] = useState<Spell[]>([]);
  const [search, setSearch] = useState("");
  const [spec, setSpec] = useState<MacroSpec>(() => emptySpec(gameClass.id));
  const [output, setOutput] = useState<MacroOutput | null>(null);

  useEffect(() => {
    api.getSpells(gameClass.id).then(setSpells);
  }, [gameClass.id]);

  useEffect(() => {
    api.buildMacro(spec, lang).then(setOutput);
  }, [spec, lang]);

  const byName = useMemo(() => new Map(spells.map((s) => [s.en, s])), [spells]);
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return spells
      .filter((s) => !q || s.fr.toLowerCase().includes(q) || s.en.toLowerCase().includes(q))
      .sort((a, b) => a[lang].localeCompare(b[lang], lang));
  }, [spells, search, lang]);

  const update = (patch: Partial<MacroSpec>) => setSpec((s) => ({ ...s, ...patch }));
  const updateSlot = (i: number, patch: Partial<SpellSlot>) =>
    update({ spells: spec.spells.map((slot, j) => (j === i ? { ...slot, ...patch } : slot)) });
  const addSpell = (spell: Spell) =>
    update({ spells: [...spec.spells, { spell: spell.en, target: "current", modifier: null, combat: null, keepActive: false }] });
  const move = (i: number, by: number) => {
    const next = [...spec.spells];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    update({ spells: next });
  };

  const issue = (x: MacroIssue) => {
    const name = (en: string) => byName.get(en)?.[lang] ?? en;
    switch (x.code) {
      case "tooLong":
        return b.issues.tooLong(x.length);
      case "unknownSpell":
        return b.issues.unknownSpell(x.spell);
      case "unreachable":
        return b.issues.unreachable(name(x.spell));
      case "shortSequence":
        return b.issues.shortSequence;
    }
  };

  const sequence = spec.mode === "sequence";

  return (
    <section className="builder">
      <header className="builder-head">
        <h2>{b.title}</h2>
        <button className="ghost small" onClick={() => setSpec(emptySpec(gameClass.id))} disabled={spec.spells.length === 0}>
          {b.clear}
        </button>
      </header>

      <div className="builder-grid">
        <div className="spell-picker">
          <input placeholder={b.search} value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="spell-list">
            {shown.map((s) => (
              <button key={s.en} className="spell-btn" onClick={() => addSpell(s)} title={lang === "fr" ? s.en : s.fr}>
                <img src={spellIconUrl(s.icon)} alt="" loading="lazy" />
                <span>{s[lang]}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="builder-main">
          <div className="segmented" role="radiogroup">
            {MODES.map((m) => (
              <button key={m} role="radio" aria-checked={spec.mode === m} className={spec.mode === m ? "active" : ""} onClick={() => update({ mode: m })}>
                {b.mode[m][0]}
              </button>
            ))}
          </div>
          <p className="hint">{b.mode[spec.mode][1]}</p>

          {sequence && (
            <div className="reset-row">
              <span>{b.reset}</span>
              <label>
                <input type="checkbox" checked={spec.reset.target} onChange={(e) => update({ reset: { ...spec.reset, target: e.target.checked } })} />
                {b.resetTarget}
              </label>
              <label>
                <input type="checkbox" checked={spec.reset.combat} onChange={(e) => update({ reset: { ...spec.reset, combat: e.target.checked } })} />
                {b.resetCombat}
              </label>
              <label>
                {b.resetSeconds}
                <input
                  type="number"
                  min={0}
                  max={600}
                  value={spec.reset.seconds ?? ""}
                  onChange={(e) => update({ reset: { ...spec.reset, seconds: e.target.value ? Number(e.target.value) : null } })}
                />
              </label>
              <label title={b.stopAtEndHint}>
                <input type="checkbox" checked={spec.reset.stopAtEnd} onChange={(e) => update({ reset: { ...spec.reset, stopAtEnd: e.target.checked } })} />
                {b.stopAtEnd}
              </label>
            </div>
          )}

          {spec.spells.length === 0 ? (
            <p className="empty">{b.empty}</p>
          ) : (
            <ol className="slots">
              {spec.spells.map((slot, i) => {
                const spell = byName.get(slot.spell);
                // En séquence, la cible et les conditions du premier sort valent pour toute la ligne.
                const conditions = !sequence || i === 0;
                return (
                  <li key={i} className="slot">
                    <div className="slot-head">
                      {spell && <img src={spellIconUrl(spell.icon)} alt="" />}
                      <strong>{spell?.[lang] ?? slot.spell}</strong>
                      <div className="slot-actions">
                        <button className="ghost small" onClick={() => move(i, -1)} disabled={i === 0} title={b.moveUp} aria-label={b.moveUp}>
                          ↑
                        </button>
                        <button
                          className="ghost small"
                          onClick={() => move(i, 1)}
                          disabled={i === spec.spells.length - 1}
                          title={b.moveDown}
                          aria-label={b.moveDown}
                        >
                          ↓
                        </button>
                        <button
                          className="ghost small danger"
                          onClick={() => update({ spells: spec.spells.filter((_, j) => j !== i) })}
                          title={b.removeSpell}
                          aria-label={b.removeSpell}
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                    <div className="slot-options">
                      {conditions && (
                        <>
                          <select
                            value={slot.target}
                            onChange={(e) => updateSlot(i, { target: e.target.value as MacroTarget })}
                            aria-label={sequence ? b.sequenceTarget : undefined}
                          >
                            {TARGETS.map((x) => (
                              <option key={x} value={x}>
                                {b.target[x]}
                              </option>
                            ))}
                          </select>
                          <select
                            value={slot.modifier ?? ""}
                            onChange={(e) => updateSlot(i, { modifier: (e.target.value || null) as MacroModifier | null })}
                          >
                            <option value="">{b.noModifier}</option>
                            {MODIFIERS.map((m) => (
                              <option key={m} value={m}>
                                {b.modifier[m]}
                              </option>
                            ))}
                          </select>
                          <select
                            value={slot.combat ?? ""}
                            onChange={(e) => updateSlot(i, { combat: (e.target.value || null) as "in" | "out" | null })}
                          >
                            <option value="">{b.anyCombat}</option>
                            <option value="in">{b.combat.in}</option>
                            <option value="out">{b.combat.out}</option>
                          </select>
                        </>
                      )}
                      <label className="check" title={b.keepActiveHint}>
                        <input type="checkbox" checked={slot.keepActive} onChange={(e) => updateSlot(i, { keepActive: e.target.checked })} />
                        {b.keepActive}
                      </label>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}

          <fieldset className="extras">
            <legend>{b.options}</legend>
            {EXTRAS.map((x) => (
              <label key={x} className="check">
                <input type="checkbox" checked={spec.extras[x]} onChange={(e) => update({ extras: { ...spec.extras, [x]: e.target.checked } })} />
                {b.extras[x]}
              </label>
            ))}
            <label className="check">
              {b.tooltip.label}
              <select value={spec.tooltip} onChange={(e) => update({ tooltip: e.target.value as MacroSpec["tooltip"] })}>
                <option value="auto">{b.tooltip.auto}</option>
                <option value="firstSpell">{b.tooltip.firstSpell}</option>
                <option value="none">{b.tooltip.none}</option>
              </select>
            </label>
          </fieldset>

          {output && (
            <div className="preview">
              <pre>{output.text || " "}</pre>
              <div className="preview-foot">
                <span className={output.length > 255 ? "too-long" : ""}>{b.length(output.length)}</span>
                <button onClick={() => onCopy(output.text)} disabled={spec.spells.length === 0 && !output.text.includes("/")}>
                  {t.copyMacro}
                </button>
              </div>
              {output.issues.length > 0 && (
                <ul className="issues">
                  {output.issues.map((x, i) => (
                    <li key={i}>{issue(x)}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
