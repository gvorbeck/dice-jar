import { useState } from 'react';
import { Field } from '@dice-jar/browser';
import { NOTATION_MAX_LENGTH } from '@dice-jar/dice';
import { Form } from './controls';

/** Free dice: the player types them, and `onRoll` gets the text. `freeRoll` reads it. */
export function Dice({ start = '', onRoll }: { start?: string; onRoll: (dice: string) => void }) {
  const [dice, setDice] = useState(start);
  return (
    <Form action="Roll dice" onSubmit={() => onRoll(dice)}>
      <Field
        label="Dice"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        max={NOTATION_MAX_LENGTH}
        value={dice}
        onChange={setDice}
      />
    </Form>
  );
}
