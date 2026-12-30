import { useState } from 'react';
import { Counter, Hint } from '@dice-jar/browser';
import { Action, type SectionProps } from '@dice-jar/app';
import { Dial } from '@/Dial';
import { panicCheck } from '@/lib/actions';
import { run, useJolts } from '@/lib/run';
import type { Character } from '@/model/character';
import { atMaxWounds, classOf } from '@/rules';
import { Icon } from '@/ui/Icon';
import { Monitor } from '@/ui/Monitor';

/** The heart monitor and the Stress dial. They are one section, because a failed Panic Check shakes the monitor. */
export function Vitals(props: SectionProps<Character>) {
  const { record: c, field } = props;
  const jolts = useJolts();
  const [before] = useState(jolts); // a panic of the character that was open before shakes nothing here
  const cls = classOf(c);
  return (
    <>
      <Monitor
        stress={c.stress}
        flat={atMaxWounds(c)}
        android={c.className === 'android'}
        jolt={jolts - before}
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
        <Action className="btn--panic" onPress={() => run(props, panicCheck(c))}>
          Panic check
        </Action>
      </div>
    </>
  );
}
