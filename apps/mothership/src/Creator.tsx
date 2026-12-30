import { useState } from 'react';
import { Button, Check, Choice, Field, RadioGroup, StepNav } from '@dice-jar/browser';
import { MAX_PROSE, allSkills, missing, type Character } from '@/model/character';
import {
  armorPoints,
  classOf,
  classSkills,
  isOpen,
  leftToPick,
  LOADOUT_ROWS,
  loadoutItems,
  maxWounds,
  pickClass,
  rollCredits,
  rollD100Row,
  rollD10Row,
  rollHealth,
  rollSaves,
  rollStats,
  save,
  skillsOfRank,
  stat,
  gearFrom,
  stimpaksIn,
  togglePick,
} from '@/rules';
import { CLASSES, SAVES, STATS, type Stat } from '@/rules/data/classes';
import { PATCHES } from '@/rules/data/patches';
import { RANK_NAMES, BONUS, type Rank } from '@/rules/data/skills';
import { TRINKETS } from '@/rules/data/trinkets';
import { NameFields, RollButton, type Up } from '@/ui';
import { Glow, Panel } from '@/ui/bits';
import { Icon } from '@/ui/Icon';

const STEPS = ['STATS', 'CLASS', 'SKILLS', 'GEAR', 'IDENTITY'] as const;
const RANKS: readonly Rank[] = [1, 2, 3];
const shown = (n: number) => (n > 0 ? n : '--');

/** Done marks for the step bar, in step order. */
const doneSteps = (c: Character) => {
  const k = classOf(c);
  return [
    c.stats.strength > 0,
    !!k && (!k.pick || !!c.pick) && c.healthMax > 0,
    !!k && leftToPick(c).every((n) => n <= 0),
    c.loadout >= 0 && c.trinket >= 0 && c.patch >= 0 && c.credits >= 0,
    !!c.name.trim(),
  ];
};

/** What the character looks like so far, beside whichever step is open. */
function SoFar({ c }: { c: Character }) {
  const skills = allSkills(c);
  return (
    <aside className="so-far" aria-label="Your character so far">
      <Panel title="SO FAR" code="DRAFT">
        <p className="so-far__name">{c.name.trim() || 'UNNAMED'}</p>
        <p className="dim">{classOf(c)?.name.toUpperCase() ?? 'NO CLASS'}</p>
        <div className="so-far__scores">
          <dl className="facts">
            {STATS.map((s) => (
              <div key={s}>
                <dt>{s.toUpperCase()}</dt>
                <dd>
                  <Glow>{shown(stat(c, s))}</Glow>
                </dd>
              </div>
            ))}
          </dl>
          <dl className="facts">
            {SAVES.map((s) => (
              <div key={s}>
                <dt>{s.toUpperCase()}</dt>
                <dd>
                  <Glow>{shown(save(c, s))}</Glow>
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <dl className="facts">
          <div>
            <dt>HEALTH</dt>
            <dd>
              <Glow>{shown(c.healthMax)}</Glow>
            </dd>
          </div>
          <div>
            <dt>MAX WOUNDS</dt>
            <dd>{maxWounds(c)}</dd>
          </div>
          <div>
            <dt>STRESS</dt>
            <dd>{c.stress}</dd>
          </div>
        </dl>
        <h3>SKILLS</h3>
        <p>{skills.length ? skills.join(', ') : 'None yet'}</p>
      </Panel>
    </aside>
  );
}

/** Creation in the order of the Player's Survival Guide, pp. 4-9: stats and saves, class and health, skills, gear, then identity. */
export function Creator({ c, up, onDone }: { c: Character; up: Up; onDone: () => void }) {
  const [step, setStep] = useState(0);
  const k = classOf(c);
  const done = doneSteps(c);
  const left = leftToPick(c);
  const owned = allSkills(c);
  const items = loadoutItems(c);
  const issues = missing(c);
  const tables = c.trinket >= 0 && c.patch >= 0 && c.credits >= 0;

  const rollLoadout = () =>
    up((d) => {
      d.loadout = rollD10Row();
      d.gear = gearFrom(loadoutItems(d));
      d.stimpaks = stimpaksIn(loadoutItems(d));
    });

  return (
    <>
      <h1>NEW CREW RECORD</h1>
      <StepNav
        label="Creation steps"
        steps={STEPS}
        step={step}
        onStep={setStep}
        mark={(i) => (
          <span className="steps__mark" role="img" aria-label={done[i] ? 'done' : 'not done'} data-done={done[i] || undefined} />
        )}
      />

      <div className="creator">
        <div className="creator__main">
          {step === 0 && (
            <Panel title="1. STATS AND SAVES" code="PSG P. 4" titleId="step">
              <h3>STATS: 2D10+25 EACH</h3>
              <ul className="tiles" data-size="stat">
                {STATS.map((s) => (
                  <li key={s} className="tile">
                    <Icon name={s} size={32} />
                    <span>{s.toUpperCase()}</span>
                    <Glow>{shown(c.stats[s])}</Glow>
                  </li>
                ))}
              </ul>
              <h3>SAVES: 2D10+10 EACH</h3>
              <ul className="tiles" data-size="save">
                {SAVES.map((s) => (
                  <li key={s} className="tile">
                    <Icon name={s} size={32} />
                    <span>{s.toUpperCase()}</span>
                    <Glow>{shown(c.saves[s])}</Glow>
                  </li>
                ))}
              </ul>
              <RollButton
                onPress={() =>
                  up((d) => {
                    d.stats = rollStats();
                    d.saves = rollSaves();
                  })
                }
              >
                {c.stats.strength ? 'ROLL AGAIN' : 'ROLL STATS AND SAVES'}
              </RollButton>
              <p className="dim">Rolls before the class adjusts them. The class adds its own in the next step.</p>
            </Panel>
          )}

          {step === 1 && (
            <>
              <Panel title="HEALTH AND STRESS" code="PSG PP. 4-5">
                <p className="big-number" role="status">
                  {c.healthMax ? <Glow>{`${c.healthMax} HEALTH`}</Glow> : 'NOT ROLLED'}
                </p>
                <RollButton onPress={() => up((d) => void (d.healthMax = d.health = rollHealth()))}>
                  {c.healthMax ? 'ROLL AGAIN' : 'ROLL HEALTH'}
                </RollButton>
                <p className="dim">Health is 1d10+10. Max Wounds: {maxWounds(c)}. Stress and Minimum Stress start at 2.</p>
              </Panel>
              <Panel title="2. CLASS" code="PSG P. 4" titleId="step">
                <RadioGroup
                  aria-label="Class"
                  className="choices"
                  value={c.className || null}
                  onChange={(v) => up((d) => pickClass(d, v as Character['className']))}
                >
                  {CLASSES.map((x) => (
                    <Choice key={x.id} value={x.id}>
                      <span className="choice__text">
                        <span className="choice__name">{x.name.toUpperCase()}</span>
                        <span className="dim">{x.adjust}</span>
                      </span>
                    </Choice>
                  ))}
                </RadioGroup>
                {k?.pick && (
                  <>
                    <h3 id="stat-pick">{k.pick > 0 ? '+5 TO ONE STAT' : '-10 TO ONE STAT'}</h3>
                    <RadioGroup
                      aria-labelledby="stat-pick"
                      className="row"
                      value={c.pick || null}
                      onChange={(v) => up((d) => void (d.pick = v as Stat))}
                    >
                      {STATS.map((s) => (
                        <Choice key={s} value={s}>
                          {s.toUpperCase()}
                        </Choice>
                      ))}
                    </RadioGroup>
                  </>
                )}
                {k && (
                  <div className="trauma">
                    <Icon name="trauma" size={44} />
                    <div>
                      <p className="dim">TRAUMA RESPONSE</p>
                      <p>{k.trauma}</p>
                    </div>
                  </div>
                )}
              </Panel>
            </>
          )}

          {step === 2 && (
            <Panel title="3. SKILLS" code="PSG P. 5" titleId="step">
              <p>
                {!k
                  ? 'Select a class first.'
                  : k.skills.length
                    ? `Your class gives: ${k.skills.join(', ')}.`
                    : 'Pick a Master Skill with its Expert and Trained prerequisites.'}
              </p>
              {k && k.paths.length > 1 && (
                <RadioGroup
                  aria-label="Skill path"
                  className="row"
                  value={String(c.path)}
                  onChange={(v) =>
                    up((d) => {
                      d.path = Number(v);
                      d.skills = [];
                    })
                  }
                >
                  {k.paths.map((p, i) => (
                    <Choice key={p.label} value={String(i)}>
                      {p.label}
                    </Choice>
                  ))}
                </RadioGroup>
              )}
              {k && (
                <p className="live" role="status">
                  LEFT TO PICK: {Math.max(0, left[0])} TRAINED, {Math.max(0, left[1])} EXPERT, {Math.max(0, left[2])} MASTER
                </p>
              )}
              <div className="skill-cols">
                {RANKS.map((r) => (
                  <section key={r} aria-labelledby={`rank-${r}`}>
                    <h3 id={`rank-${r}`}>
                      {RANK_NAMES[r]} +{BONUS[r]}
                    </h3>
                    <ul className="skill-pick">
                      {skillsOfRank(r).map((s) => {
                        const fromClass = classSkills(c).includes(s.name);
                        const has = owned.includes(s.name);
                        const can = !!k && !fromClass && (has || (isOpen(s.name, owned) && left[r - 1]! > 0));
                        return (
                          <li key={s.name}>
                            <Check selected={has} disabled={!can} onChange={() => up((d) => void (d.skills = togglePick(d, s.name)))}>
                              <span className="skill-pick__name">
                                {s.name}
                                {s.from.length > 0 && <span className="dim"> from {s.from.join(', ')}</span>}
                              </span>
                              {has && <span className="skill-pick__tag">{fromClass ? 'CLASS' : 'PICKED'}</span>}
                            </Check>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            </Panel>
          )}

          {step === 3 && (
            <>
              <Panel title="4. LOADOUT" code="PSG P. 7" titleId="step">
                <p className="row">
                  <span className="dim">D10 {c.loadout >= 0 ? c.loadout : ''}</span>
                  <span>ARMOR POINTS {items.length ? <Glow>{armorPoints(items)}</Glow> : '--'}</span>
                </p>
                <ul className="loadout" aria-hidden={items.length === 0 || undefined}>
                  {Array.from({ length: LOADOUT_ROWS }, (_, i) =>
                    i < items.length ? (
                      <li key={i}>{items[i]}</li>
                    ) : (
                      <li key={i} className="loadout__empty" aria-hidden="true">
                        {'\u00a0'}
                      </li>
                    ),
                  )}
                </ul>
                <RollButton disabled={!k} onPress={rollLoadout}>
                  {!k ? 'SELECT A CLASS FIRST' : c.loadout >= 0 ? 'ROLL AGAIN' : 'ROLL LOADOUT'}
                </RollButton>
              </Panel>
              <Panel title="TRINKET, PATCH, CREDITS" code="PSG PP. 6-9">
                <dl className="tables">
                  <div>
                    <dt>TRINKET (D100)</dt>
                    <dd>
                      {c.trinket >= 0 ? <Glow>{TRINKETS[c.trinket]!}</Glow> : '--'}
                      <Button aria-label="Reroll trinket" onPress={() => up((d) => void (d.trinket = rollD100Row()))}>
                        REROLL
                      </Button>
                    </dd>
                  </div>
                  <div>
                    <dt>PATCH (D100)</dt>
                    <dd>
                      {c.patch >= 0 ? <Glow>{PATCHES[c.patch]!}</Glow> : '--'}
                      <Button aria-label="Reroll patch" onPress={() => up((d) => void (d.patch = rollD100Row()))}>
                        REROLL
                      </Button>
                    </dd>
                  </div>
                  <div>
                    <dt>CREDITS (2D10 X 10)</dt>
                    <dd>
                      {c.credits >= 0 ? <Glow>{`${c.credits}cr`}</Glow> : '--'}
                      <Button aria-label="Reroll credits" onPress={() => up((d) => void (d.credits = rollCredits()))}>
                        REROLL
                      </Button>
                    </dd>
                  </div>
                </dl>
                <RollButton
                  onPress={() =>
                    up((d) => {
                      d.trinket = rollD100Row();
                      d.patch = rollD100Row();
                      d.credits = rollCredits();
                    })
                  }
                >
                  {tables ? 'ROLL ALL AGAIN' : 'ROLL TRINKET, PATCH, CREDITS'}
                </RollButton>
              </Panel>
            </>
          )}

          {step === 4 && (
            <Panel title="5. IDENTITY" code="PSG P. 5" titleId="step">
              <NameFields c={c} up={up} />
              <Field
                label="Personal notes"
                area
                className="field--ruled"
                max={MAX_PROSE}
                value={c.notes}
                onChange={(v) => up((d) => void (d.notes = v))}
              />
              <p className="dim">High Score starts at 0.</p>
              {issues.length > 0 ? (
                <ul className="missing">
                  {issues.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              ) : (
                <RollButton onPress={onDone}>FINISH CHARACTER</RollButton>
              )}
            </Panel>
          )}

          <div className="creator__pager">
            <Button disabled={step === 0} onPress={() => setStep(step - 1)}>
              &lt; BACK
            </Button>
            <Button disabled={step === STEPS.length - 1} onPress={() => setStep(step + 1)}>
              NEXT &gt;
            </Button>
          </div>
        </div>

        <SoFar c={c} />
      </div>
    </>
  );
}
