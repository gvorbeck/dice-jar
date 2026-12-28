import { useId, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { Button, Field, Modal } from '@dice-jar/browser';
import { useRolls, type SectionProps } from '@dice-jar/app';
import { isBad, logParts } from '@/lib/log';
import { runCommand, runShipCommand } from '@/lib/actions';
import { parseCommand, parseShipCommand } from '@/lib/command';
import type { Character } from '@/model/character';
import type { Ship } from '@/model/ship';

/** Where a hint sends the player to type. The stylesheet shows one of the two: a phone keeps the terminal on the Log tab. */
export const AtTerminal = () => (
  <>
    <span className="wide-only">in the terminal</span>
    <span className="phone-only">on the LOG tab</span>
  </>
);

/** A line of the log. Its result words have a color, or all of it when it reports harm. */
const LogText = ({ text, who }: { text: string; who: string | undefined }) => (
  <span className="log-text" data-alert={isBad(text) || undefined}>
    {who && `${who} · `}
    {logParts(text).map((p, i) =>
      p.tone ? (
        <span key={i} className="log-text__word" data-tone={p.tone}>
          {p.text}
        </span>
      ) : (
        p.text
      ),
    )}
  </span>
);

type Commands = readonly (readonly [command: string, what: string])[];
const KEEP = 8; // log lines on screen, as in the design

/** The roll log of the crew, the prompt and the list of commands. An error shows in the result line of the page. */
function Terminal({ commands, seed, exec }: { commands: Commands; seed: string; exec: (text: string) => 'clear' | 'help' | void }) {
  const { id } = useParams();
  const rolls = useRolls() ?? [];
  const [note, setNote] = useState(() => ({ text: seed, at: Date.now(), from: 0 })); // the one line of the page itself; CLEAR hides what came before
  const [text, setText] = useState('');
  const [help, setHelp] = useState(false);
  const titleId = useId();
  const lines = [
    ...rolls.map((r) => ({
      id: r.id,
      at: r.createdAt,
      text: r.detail,
      who: r.characterId === id ? undefined : r.characterName.trim() || 'UNNAMED',
    })),
    { id: 'note', at: note.at, text: note.text, who: undefined },
  ]
    .filter((l) => l.at >= note.from)
    .sort((a, b) => a.at - b.at)
    .slice(-KEEP);
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const own = exec(text);
    setText('');
    if (own === 'help') setHelp(true);
    if (own === 'clear') setNote({ text: 'LOG CLEARED.', at: Date.now(), from: Date.now() });
  };
  return (
    <div className="terminal">
      <Button variant="link" onPress={() => setHelp(true)}>
        Commands
      </Button>
      <div className="terminal__eq" aria-hidden="true">
        {Array.from({ length: 40 }, (_, i) => (
          <span key={i} className="terminal__bar" />
        ))}
      </div>
      <ol className="terminal__log" aria-label="Crew roll log">
        {lines.map((l) => (
          <li key={l.id}>
            <span aria-hidden="true">&gt; </span>
            <LogText text={l.text} who={l.who} />
          </li>
        ))}
      </ol>
      <form className="terminal__prompt" onSubmit={handleSubmit}>
        <Field label="CREW@FLATLINE:~$" value={text} onChange={setText} autoCapitalize="none" autoComplete="off" spellCheck={false} />
      </form>
      <Modal open={help} onClose={() => setHelp(false)} aria-labelledby={titleId} className="panel">
        <div className="commands">
          <h3 id={titleId}>Terminal commands</h3>
          <Button variant="link" onPress={() => setHelp(false)}>
            Close
          </Button>
          <p>Type a command at the prompt and press Enter. Names can be shortened to their first letters.</p>
          <dl className="commands__list">
            {commands.map(([command, what]) => (
              <div key={command}>
                <dt>{command}</dt>
                <dd>{what}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Modal>
    </div>
  );
}

export function CrewTerminal({ record, act }: SectionProps<Character>) {
  const exec = (text: string) => {
    const cmd = parseCommand(text, record);
    if (!cmd) return;
    if ('error' in cmd) return act({ label: 'ERROR', detail: cmd.error });
    if (cmd.do === 'clear' || cmd.do === 'help') return cmd.do;
    const result = runCommand(cmd, record);
    if (result) act(result);
  };
  return <Terminal commands={COMMANDS} seed="LINK ESTABLISHED. BIOMONITOR ONLINE." exec={exec} />;
}

export function ShipTerminal({ record, act }: SectionProps<Ship>) {
  const exec = (text: string) => {
    const cmd = parseShipCommand(text);
    if (!cmd) return;
    if ('error' in cmd) return act({ label: 'ERROR', detail: cmd.error });
    if (cmd.do === 'clear' || cmd.do === 'help') return cmd.do;
    const result = runShipCommand(cmd, record);
    if (result) act(result);
  };
  return <Terminal commands={SHIP_COMMANDS} seed="LINK ESTABLISHED. SHIP SYSTEMS ONLINE." exec={exec} />;
}

const COMMANDS: Commands = [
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

const SHIP_COMMANDS: Commands = [
  [
    'ROLL <STAT>',
    'Roll under Thrusters, Battle or Systems. A failure gives everyone aboard 1 Stress. End with + for Advantage or - for Disadvantage: ROLL BATTLE +.',
  ],
  ['ROLL <DICE>', 'Roll any dice. ROLL 1D10, ROLL 2D6+3. The result goes in the log.'],
  ['HIT 3', 'Take a hit of 3 MDMG against the Hull, then the Megadamage table.'],
  ['MDMG +1 / -1 / 3', 'Raise, lower or set Megadamage.'],
  ['HULL -1 / +1 / 2', 'Change the Hull, up to its maximum.'],
  ['FUEL -1 / +6 / 12', 'Spend, add or set fuel. With an Emergency fuel leak, each spend costs 1 more.'],
  ['CREW +1 / -2 / 8', 'Change the crew aboard, up to the crew capacity.'],
  ['O2 -10 / 300', 'Change the oxygen left once life support is offline.'],
  ['ADD <CARGO> / DROP <CARGO>', 'Add a line to the cargo, or remove the first one that matches.'],
  ['CLEAR / HELP', 'Wipe the log, or open this list.'],
];
