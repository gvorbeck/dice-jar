import { useId, useRef, useState, type FormEvent } from 'react';
import { Button, Modal } from '@dice-jar/browser';
import type { RollDoc } from '@dice-jar/firebase';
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

/** What a roll or a command reports: the log line, and the label and total kept in the crew log. An error stays on the page that made it. */
export interface Said {
  line: string;
  label: string;
  total: number;
  error?: true;
}
/** A typed line, run: an outcome, CLEAR or HELP for the terminal itself, or null for an empty line. */
export type Typed<O extends Said> = O | Said | 'clear' | 'help' | null;

/** A parsed command line, run with `run`. A parse error becomes an error line. */
export const execute = <C extends { do: string }, O extends Said>(
  cmd: C | { error: string } | null,
  run: (cmd: C) => O | null,
): Typed<O> => {
  if (!cmd) return null;
  if ('error' in cmd) return { line: cmd.error, label: 'ERROR', total: 0, error: true };
  if (cmd.do === 'clear' || cmd.do === 'help') return cmd.do;
  return run(cmd);
};

const KEEP = 8; // log lines on screen, as in the design

/**
 * The terminal's log: the crew's rolls, with the lines of another character or ship marked by name, and lines only this page sees
 * (an error, or a note like LOG CLEARED). CLEAR hides what came before.
 */
export function useLog(rolls: readonly RollDoc[] | undefined, ownId: string, seed: string) {
  const [local, setLocal] = useState<Line[]>(() => [{ id: 'seed', at: Date.now(), text: seed }]);
  const [clearedAt, setClearedAt] = useState(0);
  const seq = useRef(0); // ids for local lines: the list is capped, so its length can't tell them apart
  const say = (text: string, alert: boolean) => {
    const id = `local-${seq.current++}`;
    setLocal((l) => [...l, { id, at: Date.now(), text, ...(alert && { alert }) }].slice(-KEEP));
  };
  const lines: Line[] = [
    ...(rolls ?? []).map((r) => ({
      id: r.id,
      at: r.createdAt,
      text: r.detail,
      ...(r.characterId !== ownId && { who: r.characterName.trim() || 'UNNAMED' }),
    })),
    ...local,
  ]
    .filter((l) => l.at >= clearedAt)
    .sort((a, b) => a.at - b.at)
    .slice(-KEEP);
  const clear = () => {
    setClearedAt(Date.now());
    say('LOG CLEARED.', false);
  };
  return { lines, say, clear };
}

/** The bar that keeps the newest log line in view at the foot of the screen. */
export const LastRoll = ({ line }: { line: Line | undefined }) => (
  <div className="last-roll" role="status">
    <span className="last-roll__label">LAST ROLL</span>
    <span className="last-roll__line">{line && <LogText text={line.text} who={line.who} alert={line.alert} />}</span>
  </div>
);

/** The character sheet's commands, as the Commands dialog lists them. */
export const COMMANDS: readonly [string, string][] = [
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

/** The roll log, the command prompt and the Commands dialog. Commands run through the same actions as the page's buttons. */
export function Terminal<O extends Said>({
  commands,
  exec,
  lines,
  run,
  clear,
}: {
  commands: readonly [string, string][];
  exec: (text: string) => Typed<O>;
  lines: readonly Line[];
  run: (o: O | Said, typed: boolean) => void;
  clear: () => void;
}) {
  const [text, setText] = useState('');
  const [help, setHelp] = useState(false);
  const inputId = useId();
  const titleId = useId();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = exec(text);
    setText('');
    if (r === 'clear') return clear();
    if (r === 'help') return setHelp(true);
    if (r) run(r, true);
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
            Names can be shortened to their first letters.
          </p>
          <dl className="commands__list">
            {commands.map(([cmd, what]) => (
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
