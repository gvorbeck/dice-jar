import { Check, Field } from '@dice-jar/browser';
import { UNNATURAL_DISORDERS, VETERANS } from '@/rules/data/creation';
import { veteransOf, professionOf } from '@/rules';
import * as R from '@/rules/data/random';
import { randomInt } from '@dice-jar/game-id';
import { pick } from '@/rules/data/random';
import { Rule, RollButton, SkillPicker, TypeInput, type StepProps } from '@/ui';
import { DETAIL_FIELDS, type DetailKey, MAX_LINE } from '@/model/character';

/** `list` padded with '' to `len`, with item `i` set to `v`. */
const setAt = (list: string[], len: number, i: number, v: string) =>
  Array.from({ length: Math.max(len, list.length) }, (_, k) => (k === i ? v : (list[k] ?? '')));

export function DetailsStep({ c, up }: StepProps) {
  const veterans = veteransOf(c);
  const extra = veterans.find((v) => v.extraSkills)?.extraSkills;
  const toggleVeteran = (id: string, on: boolean) =>
    up((d) => {
      const rest = veteransOf(d)
        .map((v) => v.id)
        .filter((x) => x !== id);
      const [first = '', ...more] = on ? [...rest, id] : rest;
      d.veteran = first;
      d.moreVeterans = more;
      // Picks of an experience that is gone must not come back with it.
      if (on) return;
      const gone = VETERANS.find((v) => v.id === id);
      if (gone?.extraSkills) d.veteranSkills = [];
      if (id === 'unnatural') d.disorder = '';
    });
  const p = professionOf(c);
  const roll: Partial<Record<DetailKey, () => string>> = {
    name: () => `${pick(R.FIRST)} ${pick(R.LAST)}`,
    codename: () => pick(R.CODENAMES),
    age: () => String(24 + randomInt(40)),
    sex: () => pick(['Female', 'Male', 'Nonbinary']),
    nationality: () => pick(R.NATIONALITIES),
    appearance: () => pick(R.APPEARANCE),
    personality: () => pick(R.PERSONALITY),
    admires: () => pick(R.ADMIRES),
    dislikes: () => pick(R.DISLIKES),
    trust: () => pick(R.TRUST),
    helps: () => pick(R.HELPS),
    ...(p && { rank: () => p.name, education: () => `Trained and worked as ${p.name.toLowerCase()}.` }),
  };
  const rollMotivation = (i: number) =>
    up((d) => {
      const free = R.MOTIVATIONS.filter((x) => !d.motivations.includes(x));
      if (free.length) d.motivations = setAt(d.motivations, 5, i, pick(free));
    });
  return (
    <>
      <p className="dim">Handbook pp. 36–38 — who the Agent is, what drives them, and optionally what the work has already cost them.</p>
      <Rule />
      <div className="grid grid--wide">
        {DETAIL_FIELDS.map(({ key: k, label, max, prose }) => (
          <Field
            key={k}
            label={label}
            area={prose}
            max={max}
            slot={
              roll[k] && (
                <RollButton
                  label={label}
                  onRoll={() =>
                    up((d) => {
                      d.details[k] = roll[k]!();
                    })
                  }
                />
              )
            }
            value={c.details[k]}
            onChange={(x) =>
              up((d) => {
                d.details[k] = x;
              })
            }
          />
        ))}
      </div>
      <h3>Motivations (up to five)</h3>
      <div className="grid grid--wide">
        {Array.from({ length: 5 }, (_, i) => (
          <Field
            key={i}
            max={MAX_LINE}
            label={`Motivation ${i + 1}`}
            slot={<RollButton label={`Motivation ${i + 1}`} onRoll={() => rollMotivation(i)} />}
            value={c.motivations[i] ?? ''}
            onChange={(x) =>
              up((d) => {
                d.motivations = setAt(d.motivations, 5, i, x);
              })
            }
          />
        ))}
      </div>
      <h3>Damaged veterans (p. 38) — optional</h3>
      <p className="lbl" id="veterans">
        Choose any, or none
      </p>
      <div role="group" aria-labelledby="veterans">
        {VETERANS.map((o) => (
          <Check key={o.id} selected={veterans.includes(o)} onChange={(on) => toggleVeteran(o.id, on)}>
            <span>
              {o.name}
              <br />
              <span className="dim">{o.effects.join('; ')}</span>
            </span>
          </Check>
        ))}
      </div>
      {veterans.some((v) => v.id === 'unnatural') && (
        <div className="field">
          <span className="lbl" aria-hidden>
            New disorder (p. 72)
          </span>
          <TypeInput
            label="New disorder (p. 72)"
            suggestions={UNNATURAL_DISORDERS}
            value={c.disorder}
            onChange={(x) =>
              up((d) => {
                d.disorder = x;
              })
            }
          />
        </div>
      )}
      {extra && (
        <div className="grid mt-s">
          {Array.from({ length: extra.count }, (_, i) => (
            <SkillPicker
              key={i}
              label={`+${extra.amount}% skill ${i + 1}`}
              value={c.veteranSkills[i] ?? ''}
              onChange={(x) =>
                up((d) => {
                  d.veteranSkills = setAt(d.veteranSkills, extra.count, i, x);
                })
              }
            />
          ))}
        </div>
      )}
    </>
  );
}
