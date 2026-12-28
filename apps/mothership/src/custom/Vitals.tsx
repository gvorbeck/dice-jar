import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Counter, Hint } from '@dice-jar/browser';
import { Action, useRolls, type SectionProps } from '@dice-jar/app';
import { Dial } from '@/Dial';
import { panicCheck } from '@/lib/actions';
import { lastPanic } from '@/lib/log';
import type { Character } from '@/model/character';
import { atMaxWounds, classOf } from '@/rules';
import { Icon } from '@/ui/Icon';
import { Monitor } from '@/ui/Monitor';

/** The heart monitor and the Stress dial. A failed Panic Check shakes the monitor, from the button, the terminal or another device. */
export function Vitals({ record: c, field, act }: SectionProps<Character>) {
  const { id = '' } = useParams();
  const [opened] = useState(() => Date.now()); // an older panic shakes nothing
  const cls = classOf(c);
  return (
    <>
      <Monitor
        stress={c.stress}
        flat={atMaxWounds(c)}
        android={c.className === 'android'}
        jolt={lastPanic(useRolls(), id, opened)}
        mid={[cls?.name, c.pronouns.trim(), `High Score ${c.highScore}`].filter(Boolean).join(' · ').toUpperCase()}
        size="sheet"
      >
        {cls && (
          <div className="trauma">
            <Icon name="trauma" size={52} />
            <p>{`${cls.trigger}: ${cls.trauma}`}</p>
          </div>
        )}
      </Monitor>
      <div className="stress">
        <Dial stress={c.stress} />
        <Counter {...field('stress')} label="Stress" className="counter--stress" min={c.minStress} warn={c.stress >= 15} />
        <Hint>Minimum Stress {c.minStress}. Type MIN +1 or MIN -1 in the terminal to change it.</Hint>
        <Action className="btn--panic" onPress={() => act(panicCheck(c))}>
          Panic check
        </Action>
      </div>
    </>
  );
}
