// @vitest-environment jsdom
import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { Check, Counter, Field, Hint, NumField, Select, ToastEntry, ToastProvider } from '@dice-jar/browser';
import { GameContext } from './context';
import { freeRoll } from './freeRoll';
import { Action, Dice, Facts, Form, Items, Picks, Row, Score, defineGame, defineRecord, defineView, type SectionProps } from './index';

// The smallest game that has every shared control once. docs/new-game.md points to it.
const schema = z.object({
  name: z.string().max(40),
  hp: z.number().min(0).max(9),
  sworn: z.boolean(),
  items: z.array(z.string()).max(9),
  done: z.boolean(),
});
type Hero = z.infer<typeof schema>;
const kin = [
  { value: 'elf', label: 'Elf', text: 'Tall' },
  { value: 'orc', label: 'Orc', off: 'Taken' },
];

function All({ field, record, up, act }: SectionProps<Hero>) {
  const [n, setN] = useState(1);
  return (
    <>
      <Row>
        <Field {...field('name')} label="Name" />
        <Counter {...field('hp')} label="HP" className="counter--hp" note="Rest heals" />
        <Check {...field('sworn')}>Sworn</Check>
      </Row>
      <Score
        label="Might"
        value={2}
        text="+2"
        className="score--might"
        onRoll={() => act({ label: 'Might', detail: 'd20 12 + 2', total: 14, tone: 'success' })}
      >
        <Hint>DR 12</Hint>
      </Score>
      <Score label="Armor" value={1} />
      <Facts rows={[{ label: 'Silver', value: 30 }]} />
      <Picks label="Kin" value="elf" options={kin} onChange={() => {}} />
      <Picks label="Gifts" count={1} value={['elf']} options={kin} onChange={() => {}} />
      <Items label="Pack" items={record.items} name={(i) => i} update={(change) => up((d) => void (d.items = change(d.items)))}>
        {() => <Hint>d6</Hint>}
      </Items>
      <Form action="Take damage" off={n < 1 && 'Enter the damage'} onSubmit={() => {}}>
        <NumField label="Damage" value={n} onChange={setN} />
        <Select visible label="Type" value="a" options={[{ value: 'a', label: 'Cut' }]} onChange={() => {}} />
      </Form>
      <Action className="btn--rest" off="Already whole" onPress={() => {}}>
        Rest
      </Action>
      <Dice read={freeRoll} act={act} />
    </>
  );
}
const steps = [
  { id: 'kin', title: 'Kin', source: 'p. 3', missing: (r: Hero) => !r.name && 'Write a name', Body: All },
  { id: 'gear', title: 'Gear', Body: () => null },
];
const hero = defineRecord({
  path: 'c',
  noun: 'Hero',
  plural: 'Heroes',
  collection: 'heroes',
  card: (s) => ({ title: s.name || 'Unnamed', lines: [] }),
  view: () =>
    Promise.resolve({
      default: defineView<Hero, Pick<Hero, 'name'>>({
        schema,
        empty: () => ({ name: '', hp: 5, sworn: false, items: ['Rope'], done: false }),
        isBlank: () => false,
        summary: ({ name }) => ({ name }),
        name: { of: (r) => r.name, set: (r, name) => void (r.name = name), max: 40 },
        create: { steps, finish: 'Begin', edit: 'Edit', isDone: (r) => r.done, done: (r) => void (r.done = true) },
        sheet: [
          { id: 'gear', title: 'Gear', fold: 'picks', Body: () => null },
          { id: 'oath', title: 'Oath', ask: 'Choose 1', fold: 'all', missing: () => 'Choose an oath', Body: () => null },
        ],
      }),
    }),
});

/** One line for each element: the tag, the classes, and the attributes that a theme can use. */
const outline = (e: Element, depth = 0): string => {
  const own = [...e.classList].filter((c) => !c.startsWith('react-aria')).map((c) => `.${c}`);
  const attributes = [...e.attributes]
    .filter(({ name }) => /^(role|disabled|aria-(current|label)|data-(current|folded|section|tone|noted|warn|ok))$/.test(name))
    .map(({ name, value }) => (value && value !== 'true' ? `[${name}="${value}"]` : `[${name}]`));
  const numbers = e.getAttribute('style')?.match(/--(value|max): \d+/g) ?? [];
  const line = [e.localName + own.join('') + attributes.join(''), ...numbers].join('  ');
  return [`${'  '.repeat(depth)}${line}`, ...[...e.children].map((c) => outline(c, depth + 1))].join('\n');
};
const none = () => Promise.resolve();
const game = defineGame({
  app: 'hero',
  site: { name: 'Hero', sep: ' · ' },
  recentKey: 'hero.games',
  idWords: () => Promise.resolve([]),
  records: [hero],
  legal: () => null,
});
const page = async (done: boolean) => {
  const view = await hero.load();
  return render(
    <MemoryRouter>
      <GameContext value={{ game, home: 'App' }}>
        <ToastProvider Entry={ToastEntry}>
          <view.Page
            path="c"
            init={{ ...(view.empty() as Hero), done }}
            save={none}
            watch={() => () => {}}
            deleteIfBlank={none}
            log={none}
            back={<a href="/g/x">Back</a>}
            canPrint
          />
        </ToastProvider>
      </GameContext>
    </MemoryRouter>,
  );
};

// A theme and a browser test depend on these names. `npx vitest run -u` writes the file; the PR shows the difference.
it('the HTML of a record page is contract.txt', async () => {
  const creator = await page(false);
  fireEvent.click(screen.getByRole('button', { name: /Might/ }));
  const a = [...creator.container.children].map((e) => outline(e)).join('\n');
  creator.unmount();
  const sheet = await page(true);
  await expect(`${a}\n\n${[...sheet.container.children].map((e) => outline(e)).join('\n')}\n`).toMatchFileSnapshot('contract.txt');
});
