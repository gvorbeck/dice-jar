import { useId, useState, type FormEvent } from 'react';
import { Button, Modal } from '@dice-jar/browser';
import { runCommand, type Outcome } from '@/lib/actions';
import { parseCommand } from '@/lib/command';
import type { Character } from '@/model/character';
import { LogText, Panel } from '@/ui/bits';

export interface Line {
  id: string;
  at: number;
  text: string;
  /** The character of another player's line. */
  who?: string;
  /** An error line, shown in alert. */
  alert?: boolean;
}

const COMMANDS: readonly [string, string][] = [
  [
    'ROLL <STAT OR SAVE>',
    'Roll under a stat or save. ROLL FEAR, ROLL COMBAT. A failure adds 1 Stress. End with + for Advantage or - for Disadvantage: ROLL FEAR +.',
  ],
  ['ROLL <DICE>', 'Roll any dice. ROLL 1D20, ROLL 2D6+3, ROLL D%. The result goes in the log.'],
  [
    'PANIC',
    'Make a Panic Check against current Stress. A panic rolls the Panic table and applies its Stress, Minimum Stress and Condition. PANIC + or PANIC - for Advantage or Disadvantage.',
  ],
  [
    'REST',
    'Rest somewhere safe: a Rest Save on your worst Save. A success lowers Stress by the ones digit. REST + or REST - for Advantage or Disadvantage.',
  ],
  ['STRESS +1 / -2 / 9', 'Raise, lower or set Stress.'],
  ['MIN +1 / -1 / 3', 'Raise, lower or set Minimum Stress. Panic results and Wounds change it. Stress never drops under it.'],
  ['HP -3 / +2 / 12', 'Change Health. Hitting zero gives a Wound and resets Health.'],
  ['CREDITS -100 / +500 / 2000', 'Spend, earn or set credits. CR works too.'],
  ['WOUND +1 / -1', 'Add or remove a Wound.'],
  ['DAMAGE <WEAPON>', 'Roll the damage of a weapon in your kit. DAMAGE RIFLE, or DAMAGE RIFLE + for Advantage. DMG works too.'],
  [
    'INJURY <TYPE>',
    'Roll the Wound table: BLUNT, BLEEDING, GUNSHOT, FIRE (or EXPLOSIVES), GORE (or MASSIVE). The result stays on the sheet. INJURY HEAL RIB removes one.',
  ],
  [
    'ADD <ITEM> / DROP <ITEM>',
    'Add an item to your kit, or lose the first one that matches. ADD STIMPAK 2 and DROP STIMPAK change the Stimpak count.',
  ],
  ['CLEAR / HELP', 'Wipe the log, or open this list.'],
];

/** The roll log, the command prompt and the Commands dialog. Commands run through the same actions as the sheet's buttons. */
export function Terminal({
  c,
  lines,
  run,
  say,
  clear,
}: {
  c: Character;
  lines: readonly Line[];
  run: (o: Outcome, typed: boolean) => void;
  say: (text: string, alert: boolean) => void;
  clear: () => void;
}) {
  const [text, setText] = useState('');
  const [help, setHelp] = useState(false);
  const inputId = useId();
  const titleId = useId();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const cmd = parseCommand(text, c);
    setText('');
    if (!cmd) return;
    if ('error' in cmd) return say(cmd.error, true);
    if (cmd.do === 'clear') return clear();
    if (cmd.do === 'help') return setHelp(true);
    const o = runCommand(cmd, c);
    if (o) run(o, true);
  };

  return (
    <Panel
      title="TERMINAL"
      code={
        <>
          CREW ROLL LOG{' '}
          <Button variant="link" onPress={() => setHelp(true)}>
            COMMANDS
          </Button>
        </>
      }
      titleId="terminal"
      className="terminal"
    >
      <div className="terminal__eq" aria-hidden="true">
        {Array.from({ length: 40 }, (_, i) => (
          <span key={i} className="terminal__bar" />
        ))}
      </div>
      <ol className="terminal__log" aria-labelledby="terminal">
        {lines.map((l) => (
          <li key={l.id}>
            <span aria-hidden="true">&gt; </span>
            <LogText text={l.text} who={l.who} alert={l.alert} />
          </li>
        ))}
      </ol>
      <form className="terminal__prompt" onSubmit={submit}>
        <label htmlFor={inputId}>CREW@FLATLINE:~$</label>
        <input
          id={inputId}
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
        />
      </form>
      <Modal open={help} onClose={() => setHelp(false)} aria-labelledby={titleId} className="panel">
        <div className="commands">
          <div className="commands__head">
            <h2 id={titleId}>TERMINAL COMMANDS</h2>
            <Button variant="link" onPress={() => setHelp(false)}>
              CLOSE
            </Button>
          </div>
          <p>
            Click the prompt at the bottom of the terminal, type a command and press Enter. Results appear in the log and the last-roll bar.
            Names can be shortened: ROLL STR works.
          </p>
          <dl className="commands__list">
            {COMMANDS.map(([cmd, what]) => (
              <div key={cmd}>
                <dt>{cmd}</dt>
                <dd>{what}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Modal>
    </Panel>
  );
}
