import { cn } from '@dice-jar/cn';
import { ABILITIES, ABILITY_NAMES, pastAnswers, pastTables, signed, type Ability, type Scores } from '@/rules';
import { classById } from '@/rules/data/classes';

const mod = (n: number) => cn('cr-ability__mod', n < 0 && 'cr-ability__mod--neg', n === 6 && 'cr-ability__mod--max');

/** The four abilities as AbilityScore boxes; the modifier is the big number (p. 27). With `onTest`, each box rolls a test of its ability. */
export const Abilities = ({
  scores,
  onTest,
  drs,
}: {
  scores: Scores;
  onTest?: (a: Ability) => void;
  /** Each ability's test DR, shown when it isn't 12. */
  drs?: Record<Ability, number>;
}) =>
  onTest ? (
    <div className="cr-abilities">
      {ABILITIES.map((a) => (
        <button key={a} className="cr-ability cr-ability--roll" onClick={() => onTest(a)}>
          <span className="sr-only">Test </span>
          <span className="cr-ability__name">
            <span className="cr-ability__abbr">{a.toUpperCase()}</span>
            <span className="cr-label">{ABILITY_NAMES[a]}</span>
          </span>
          <span className={mod(scores[a])}>{signed(scores[a])}</span>
          {drs && drs[a] !== 12 && <span className="cr-ability__hint">tests at DR{drs[a]}</span>}
        </button>
      ))}
    </div>
  ) : (
    <dl className="cr-abilities">
      {ABILITIES.map((a) => (
        <div key={a} className="cr-ability">
          <dt className="cr-ability__name">
            <span className="cr-ability__abbr">{a.toUpperCase()}</span>
            <span className="cr-label">{ABILITY_NAMES[a]}</span>
          </dt>
          <dd className={mod(scores[a])}>{signed(scores[a])}</dd>
        </div>
      ))}
    </dl>
  );

/** A class's standing rules, one line each, its Salt, Spit and Silver past, and where to read the rest. */
export function ClassNotes({
  classId,
  features,
  background = [],
}: {
  classId: string;
  features?: readonly string[];
  background?: readonly string[];
}) {
  const cls = classById(classId);
  // A pick that is itself a thing you carry lives in the gear, so dropping it there drops it everywhere.
  // The past's things are in the gear; the rest is told here.
  const past = pastTables(classId)
    .filter((t) => !t.item)
    .map((t) => ({ t, answers: pastAnswers(background, t).filter(Boolean) }))
    .filter((x) => x.answers.length > 0);
  const shown = (features ?? []).filter((f) => cls?.table?.rows.find((r) => r.name === f)?.item !== true);
  if (!cls)
    return (
      <div className="class-notes">
        <ul>
          <li>Without a class: d2 Omens, HP Toughness + d8, and two abilities roll 4d6 dropping the lowest.</li>
        </ul>
        <p className="class-notes__source">Barebones pp. 21, 27, 29, 37</p>
      </div>
    );
  return (
    <div className="class-notes">
      {shown.length > 0 && (
        <p className="class-notes__features">
          <span className="cr-label">{cls.table?.label ?? 'Gifts'}</span> {shown.join(', ')}
        </p>
      )}
      <ul>
        {cls.rules.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
      {past.length > 0 && (
        <dl className="class-notes__past">
          {past.map(({ t, answers }) => (
            <div key={t.label}>
              <dt className="cr-label">{t.label}</dt>
              <dd>
                {answers.join(', ')}
                {t.note && <span className="dim"> ({t.note})</span>}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <p className="class-notes__source">
        The rest is in {cls.source}
        {past.length > 0 && ' and Salt, Spit and Silver'}
      </p>
    </div>
  );
}
