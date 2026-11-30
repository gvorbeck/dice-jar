import { cn } from '@dice-jar/cn';
import { ABILITIES, ABILITY_NAMES, signed, type Ability, type Scores } from '@/rules';
import { classById } from '@/rules/data/classes';

const mod = (n: number) => cn('cr-ability__mod', n < 0 && 'cr-ability__mod--neg', n === 6 && 'cr-ability__mod--max');

/** The four abilities as AbilityScore boxes; the modifier is the big number (p. 27). With `onTest`, each box rolls a test of its ability. */
export const Abilities = ({ scores, onTest }: { scores: Scores; onTest?: (a: Ability) => void }) =>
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
      {features && features.length > 0 && (
        <p className="class-notes__features">
          <span className="cr-label">{cls.table?.label ?? 'Gifts'}</span> {features.join(', ')}
        </p>
      )}
      <ul>
        {cls.rules.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
      {background.length > 0 && (
        <dl className="class-notes__past">
          {background.map((line) => {
            const [label, text] = line.split(/: (.*)/s);
            return (
              <div key={line}>
                <dt className="cr-label">{label}</dt>
                <dd>{text}</dd>
              </div>
            );
          })}
        </dl>
      )}
      <p className="class-notes__source">
        The rest is in {cls.source}
        {background.length > 0 && ' and Salt, Spit and Silver'}
      </p>
    </div>
  );
}
