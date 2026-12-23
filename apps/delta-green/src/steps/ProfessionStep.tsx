import { useState } from 'react';
import { Select, useUndoToast, Button, Check, Field, NumField, Choice, RadioGroup } from '@dice-jar/browser';
import { PROFESSIONS, GROUP_LABEL, POSTINGS, type Group } from '@/rules/data/professions';
import { PACKAGES } from '@/rules/data/creation';
import { okWarn } from '@/rules/outcome';
import {
  BONUS_PICKS,
  BONUS_POINTS,
  MAX_CREATION_SKILL,
  TYPED_SKILLS,
  TYPE_SUGGESTIONS,
  baseRating,
  familyOf,
  typeOf,
} from '@/rules/data/skills';
import {
  CUSTOM_ID,
  CUSTOM_MAX_RATING,
  customBudget,
  customLeft,
  duplicatesKit,
  plural,
  professionOf,
  slotsOf,
  type Alt,
  type Slot,
} from '@/rules';
import { MAX_NAME } from '@/model/character';
import { Label, Rule, SkillPicker, SkillTable, TypeInput, type StepProps } from '@/ui';

const altLabel = (a: Alt) => `${a.family}${a.type ? `(${a.type})` : a.askType ? ' (type)' : ''} ${a.rating}%`;

export function ProfessionStep({ c, up }: StepProps) {
  const p = professionOf(c);
  const kit = p && slotsOf(p);
  const [adjusting, setAdjusting] = useState(''); // skill being picked; added once a typed skill has its type
  const undoToast = useUndoToast();
  const setType = (slot: string, v: string) =>
    up((d) => {
      d.types[slot] = v;
    });
  // A typed skill waits for its Add button: the type input changes on every keystroke, so "S" would be added as "Spanish" starts.
  const addAdjust = (k: string) => {
    setAdjusting('');
    up((d) => {
      d.adjust[k] ??= 10;
    });
  };

  // Both throw away choices the player made, so each offers them back.
  const changeProfession = (v: string) => {
    const { professionId, orPicks, picks, types } = c;
    up((d) => {
      d.professionId = v;
      d.orPicks = {};
      d.picks = [];
      d.types = {};
    });
    if (!picks.length && !Object.keys(orPicks).length && !Object.keys(types).length) return;
    undoToast('Changed profession', () => up((d) => void Object.assign(d, { professionId, orPicks, picks, types })));
  };
  const choosePackage = (v: string) => {
    const { bonusPackage, bonus } = c;
    const pack = PACKAGES.find((k) => k.id === v);
    up((d) => {
      d.bonusPackage = v;
      if (pack) d.bonus = pack.skills.map((s) => (s === '?' ? '' : s.replaceAll('*', '')));
    });
    if (!pack || !bonus.some(Boolean)) return;
    undoToast('Replaced bonus skills', () => up((d) => void Object.assign(d, { bonusPackage, bonus })));
  };

  const typeInput = (slot: string, alt: Alt) =>
    alt.askType ? (
      <TypeInput
        label={`${alt.family} type`}
        suggestions={TYPE_SUGGESTIONS[alt.family] ?? []}
        value={c.types[slot] ?? ''}
        onChange={(v) => setType(slot, v)}
        inline
      />
    ) : null;

  const fixedSlot = (s: Slot) =>
    s.alts.length === 1 ? (
      <li key={s.id}>
        {altLabel(s.alts[0]!)}
        {typeInput(s.id, s.alts[0]!)}
      </li>
    ) : (
      <li key={s.id}>
        <RadioGroup
          aria-label={s.alts.map(altLabel).join(' or ')}
          value={String(c.orPicks[s.id] ?? 0)}
          onChange={(v) =>
            up((d) => {
              d.orPicks[s.id] = Number(v);
              d.picks = d.picks.filter((id) => {
                const o = kit!.options.find((x) => x.id === id);
                return o && !duplicatesKit(d, o);
              });
            })
          }
        >
          {s.alts.map((a, i) => (
            <Choice key={i} value={String(i)}>
              {altLabel(a)}
            </Choice>
          ))}
        </RadioGroup>
        {typeInput(s.id, s.alts[c.orPicks[s.id] ?? 0]!)}
      </li>
    );

  const budget = customBudget(c.custom.bonds),
    left = customLeft(c);
  const postings = POSTINGS.filter((x) => p && x.professions.includes(p.id));

  return (
    <>
      <p className="dim">
        Handbook pp. 20–28, 106–163 — a profession replaces base ratings with its kit and sets your Bonds. Then spend 8 × +{BONUS_POINTS}%
        bonus points (max {MAX_CREATION_SKILL}%).
      </p>
      <Rule />
      <div className="grid grid--split">
        <RadioGroup value={c.professionId} onChange={changeProfession}>
          <Label className="lbl">Profession ({PROFESSIONS.length})</Label>
          <div className="group-list">
            {(['core', 'additional', 'agency'] as Group[]).map((g) => (
              <div key={g}>
                <h3>{GROUP_LABEL[g]}</h3>
                {PROFESSIONS.filter((x) => x.group === g).map((x) => (
                  <Choice key={x.id} value={x.id}>
                    {x.name} <span className="dim">· {x.bonds}B</span>
                  </Choice>
                ))}
              </div>
            ))}
            <div>
              <h3>Your own</h3>
              <Choice value={CUSTOM_ID}>
                Build a new profession <span className="dim">· p. 26</span>
              </Choice>
            </div>
          </div>
        </RadioGroup>

        <div>
          {c.professionId === CUSTOM_ID ? (
            <>
              <h3>New profession</h3>
              <Field
                label="Name"
                value={c.custom.name}
                max={MAX_NAME}
                onChange={(v) =>
                  up((d) => {
                    d.custom.name = v;
                  })
                }
              />
              <div className="row mt-s">
                <Select
                  visible
                  label="Bonds"
                  className="auto-width"
                  value={String(c.custom.bonds)}
                  onChange={(v) =>
                    up((d) => {
                      d.custom.bonds = Number(v);
                    })
                  }
                  options={[1, 2, 3, 4].map((n) => ({ value: String(n), label: String(n) }))}
                />
                <span className="dim">
                  {budget} points · <span {...okWarn(left === 0)}>{left} left</span> · max {CUSTOM_MAX_RATING}% each
                </span>
              </div>
              {c.custom.skills.map((k, i) => (
                <div key={i} className="row row--nowrap">
                  <SkillPicker
                    label={`Skill ${i + 1}`}
                    value={k}
                    onChange={(v) =>
                      up((d) => {
                        d.custom.skills[i] = v;
                      })
                    }
                  />
                  <NumField
                    label={`Points ${i + 1}`}
                    value={c.custom.points[i] ?? 0}
                    min={0}
                    max={CUSTOM_MAX_RATING}
                    onChange={(v) =>
                      up((d) => {
                        d.custom.points[i] = v;
                      })
                    }
                  />
                  {k && <span className="dim">→ {baseRating(k) + (c.custom.points[i] ?? 0)}%</span>}
                </div>
              ))}
            </>
          ) : !p || !kit ? (
            <p className="dim">Select a profession.</p>
          ) : (
            <>
              <h3>{p.name}</h3>
              <p className="dim">
                {p.page}
                {p.stats.length ? ` · recommended ${p.stats.join(', ')} ≥ 10` : ''} · {plural(p.bonds, 'bond')}
              </p>
              <h3>Professional skills</h3>
              <ul className="plain-list">{kit.fixed.map(fixedSlot)}</ul>
              {kit.n > 0 && (
                <>
                  <h3>
                    Choose {kit.n}{' '}
                    <span {...okWarn(c.picks.length === kit.n)}>
                      ({c.picks.length}/{kit.n})
                    </span>
                  </h3>
                  {kit.options.map((o) => {
                    const on = c.picks.includes(o.id);
                    const have = !on && duplicatesKit(c, o);
                    return (
                      <div key={o.id}>
                        <Check
                          id={o.id}
                          selected={on}
                          disabled={!on && (have || c.picks.length >= kit.n)}
                          onChange={(v) =>
                            up((d) => {
                              d.picks = v ? [...d.picks, o.id] : d.picks.filter((x) => x !== o.id);
                            })
                          }
                        >
                          {o.alts.map(altLabel).join(' / ')}
                          {have && <span className="dim"> · already have</span>}
                        </Check>
                        {on && typeInput(o.id, o.alts[0]!)}
                      </div>
                    );
                  })}
                </>
              )}
              {postings.length > 0 && (
                <>
                  <h3>Posting suggestions</h3>
                  {postings.map((x) => (
                    <p key={x.unit} className="dim">
                      {x.agency} {x.unit} ({x.page}): {x.bonus.join(', ')}
                    </p>
                  ))}
                </>
              )}
            </>
          )}
        </div>
      </div>

      <h3>Bonus skill points</h3>
      <div className="row">
        <Select
          visible
          label="Package (p. 27)"
          className="auto-width"
          value={c.bonusPackage}
          onChange={choosePackage}
          options={[{ value: '', label: '— custom —' }, ...PACKAGES.map((k) => ({ value: k.id, label: k.name }))]}
        />
        <span className="dim">Pick {BONUS_PICKS}; repeats stack. Not Unnatural.</span>
      </div>
      <div className="grid mt-s">
        {c.bonus.map((k, i) => (
          <SkillPicker
            key={i}
            label={`Bonus ${i + 1} (+${BONUS_POINTS})`}
            value={k}
            onChange={(v) =>
              up((d) => {
                d.bonus[i] = v;
              })
            }
          />
        ))}
      </div>
      <h3>Handler adjustments</h3>
      <p className="dim">Agreed fudges, added to the skill's total (±99). Marked ± on the sheet; a positive one skips the 80% warning.</p>
      {Object.entries(c.adjust).map(([k, n]) => {
        const handleRemoveAdjustment = () => {
          up((d) => {
            delete d.adjust[k];
          });
          // Not restored over a skill adjusted again since.
          undoToast(`Removed ${k} adjustment`, () =>
            up((d) => {
              if (!(k in d.adjust)) d.adjust[k] = n;
            }),
          );
        };
        return (
          <div key={k} className="row row--adjust">
            <span>{k}</span>
            <NumField
              label={`${k} adjustment`}
              value={n}
              min={-99}
              max={99}
              onChange={(v) =>
                up((d) => {
                  d.adjust[k] = v;
                })
              }
            />
            <Button onPress={handleRemoveAdjustment}>Remove</Button>
          </div>
        );
      })}
      <div className="row">
        <SkillPicker
          label="Adjust skill"
          value={adjusting}
          onChange={(k) => (k && !TYPED_SKILLS.includes(familyOf(k)) ? addAdjust(k) : setAdjusting(k))}
        />
        {TYPED_SKILLS.includes(familyOf(adjusting)) && (
          <Button disabled={!typeOf(adjusting).trim()} onPress={() => addAdjust(adjusting)}>
            Add
          </Button>
        )}
      </div>
      <h3>Skills so far</h3>
      <div className="cols">
        <SkillTable c={c} onlyTouched />
      </div>
    </>
  );
}
