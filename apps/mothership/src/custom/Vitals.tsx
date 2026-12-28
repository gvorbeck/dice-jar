import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Counter } from '@dice-jar/browser';
import { Action, useRolls, type SectionProps } from '@dice-jar/app';
import { Dial } from './Dial';
import { panicCheck } from '@/lib/actions';
import { lastPanic } from '@/lib/log';
import type { Character } from '@/model/character';
import { atMaxWounds, classOf } from '@/rules';
import { Icon } from './Icon';
import { Monitor } from './Monitor';
import { AtTerminal } from './Terminal';

/** The heart monitor and the Stress dial. A failed Panic Check shakes the monitor, from the button, the terminal or another device. */
export function Vitals({ record: c, field, act }: SectionProps<Character>) {
  const { id = '' } = useParams();
  const [opened] = useState(() => Date.now()); // an older panic shakes nothing
  const cls = classOf(c);
  const who = [cls?.name, c.pronouns.trim()].filter(Boolean).join(' · ').toUpperCase();
  return (
    <>
      <Monitor
        stress={c.stress}
        flat={atMaxWounds(c)}
        android={c.className === 'android'}
        jolt={lastPanic(useRolls(), id, opened)}
        mid={
          <>
            {who}
            <span className="wide-only">
              {who && ' · '}HIGH SCORE {c.highScore}
            </span>
          </>
        }
        size="sheet"
      >
        {cls && (
          <div className="trauma">
            <Icon name="trauma" size={52} />
            <div>
              <p className="dim">TRAUMA RESPONSE · TRIGGER: {cls.trigger}</p>
              <p>{cls.trauma}</p>
            </div>
          </div>
        )}
      </Monitor>
      <div className="stress">
        <h3 className="section__title">Stress</h3>
        <small className="section__source">MIN {c.minStress}</small>
        <div className="section__body">
          <div className="stress__row">
            <Dial stress={c.stress} />
            <Counter {...field('stress')} label="Stress" className="counter--stress" min={c.minStress} warn={c.stress >= 15} />
          </div>
          <p className="dim">
            Minimum Stress: type MIN +1 or MIN -1 <AtTerminal />.
          </p>
          <Action className="btn--panic" onPress={() => act(panicCheck(c))}>
            Panic check
          </Action>
        </div>
      </div>
    </>
  );
}
