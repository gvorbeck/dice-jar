import { Suspense, useState } from 'react';
import { expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import { z } from 'zod';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider, ToastEntry } from '@dice-jar/browser';
import { useSectionProps, type Section } from '@dice-jar/app';
import { RecordsContext } from '@dice-jar/app/records';
import { firestoreMockModule } from '@/test/firestoreMock';
import { parseSteading } from '@/lib/gameParsing';
import type { SteadingData, Threat } from '@/model';

vi.mock('firebase/app', () => ({ initializeApp: () => ({}) }));
vi.mock('firebase/firestore', () => firestoreMockModule());

import gm, { type GmPage } from './gm';
import steading from './steading';

const PARTY = { c: { data: [{ id: 'fox', data: { name: 'Wynn', playbook: 'fox' } }] } };
const ANY = z.custom<never>(() => true);
let saved: unknown;
function Harness<T extends object>({ sections, id, start }: { sections: readonly Section<T>[]; id: string; start: T }) {
  const [record, setRecord] = useState(start);
  saved = record;
  const up = (change: (next: T) => void) =>
    setRecord((now) => {
      const next = structuredClone(now);
      change(next);
      return next;
    });
  const { Body } = sections.find((s) => s.id === id)!;
  const props = useSectionProps<T>(ANY, record, up, () => {});
  return <Body {...props} />;
}
const show = <T extends object>(sections: readonly Section<T>[], id: string, start: T) =>
  render(
    <MemoryRouter>
      <ToastProvider Entry={ToastEntry}>
        <RecordsContext value={PARTY}>
          <Suspense>
            <Harness sections={sections} id={id} start={start} />
          </Suspense>
        </RecordsContext>
      </ToastProvider>
    </MemoryRouter>,
  );
const showSteading = (id: string, start: SteadingData) => show(steading.sheet, id, start);
const showThreats = (...threatList: Threat[]) => show(gm.sheet, 'threats', { threatList } as GmPage);
const now = () => saved as SteadingData;
const threats = () => (saved as GmPage).threatList!;
const press = async (name: string | RegExp) => userEvent.click(await screen.findByRole('button', { name }));
const type = async (name: string | RegExp, text: string) => userEvent.type(await screen.findByRole('textbox', { name }), text);
const pick = async (name: string, option: string) => userEvent.selectOptions(screen.getByRole('combobox', { name }), option);
const row = (name: string) => screen.getAllByRole('listitem').find((x) => x.firstElementChild?.textContent === name)!;

const MARA = { id: 'a', name: 'Mara' };
const DEWI = { id: 'b', name: 'Dewi' };

it('adds a resident with a name, and opens it for changes', async () => {
  showSteading('residents', {});
  await press('Add NPC');
  const save = await screen.findByRole('button', { name: /^Save NPC/ });
  expect((save as HTMLButtonElement).disabled).toBe(true); // no name yet
  await type('Name *', 'Mara');
  await type('Occupation', 'smith');
  await userEvent.type(screen.getByRole('combobox', { name: 'Traits' }), 'curi');
  await userEvent.click(screen.getByRole('option', { name: 'curious' }));
  await userEvent.type(screen.getByRole('combobox', { name: 'Tags' }), 'miller, old{Enter}');
  await pick('Place', 'The Granary');
  await press('Save NPC');
  expect(now().residents).toEqual([
    {
      id: expect.any(String),
      name: 'Mara',
      occupation: 'smith',
      traits: ['curious'],
      tags: ['miller', 'old'],
      placeId: 'place-the-granary',
    },
  ]);
  expect(within(row('Mara')).getByText('The Granary')).toBeTruthy();
  await press('Edit Mara');
  await pick('Place', 'No place');
  await press('Save NPC');
  expect(now().residents![0]!.placeId).toBeFalsy();
});

it('saves nothing before Save, and only Cancel closes a changed dialog', async () => {
  showSteading('neighbors', {});
  await press('Add NPC');
  await type('Name *', 'Mara');
  await userEvent.keyboard('{Escape}');
  expect(screen.getByRole('dialog')).toBeTruthy();
  await press('Cancel');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(now().neighbors).toBeUndefined();
});

it('takes the last tag away with Backspace, and keeps a typed one when the player goes on', async () => {
  showSteading('residents', { residents: [{ ...MARA, tags: ['miller', 'old'] }] });
  await press('Edit Mara');
  await userEvent.type(screen.getByRole('combobox', { name: 'Tags' }), '{Backspace}kind');
  await press('Save NPC');
  expect(now().residents![0]!.tags).toEqual(['miller', 'kind']);
});

it('gives a random name to a neighbor, and a random trait', async () => {
  showSteading('neighbors', {});
  await press('Add NPC');
  await press('Random name');
  await press('Random trait');
  await press('Save NPC');
  expect(now().neighbors![0]!.name).not.toBe('');
  expect(now().neighbors![0]!.traits).toHaveLength(1);
});

it('marks one person dead, removes one, and Undo brings that one back', async () => {
  showSteading('residents', { residents: [MARA, DEWI] });
  await press('Mark Mara as dead');
  expect(now().residents).toEqual([{ ...MARA, dead: true }, DEWI]);
  await press('Remove Dewi');
  expect(now().residents).toEqual([{ ...MARA, dead: true }]);
  await press('Undo');
  expect(now().residents).toHaveLength(2);
});

it('shows the occupation and every label of a person in one row', () => {
  showSteading('residents', {
    residents: [
      {
        ...MARA,
        occupation: 'smith',
        traits: ['curious'],
        tags: ['old'],
        relationships: [{ id: 'r', type: 'rival', targetId: 'b', targetKind: 'neighbor' }],
      },
    ],
    neighbors: [DEWI],
  });
  const line = row('Mara').querySelector('.entry__labels')!;
  expect([...line.children].flatMap((x) => (x.children.length ? [...x.children] : [x])).map((x) => x.textContent)).toEqual([
    'smith',
    'curious',
    'old',
    'rival: Dewi',
  ]);
});

it('shows no place for a link to a place that is gone', async () => {
  showSteading('residents', { residents: [{ ...MARA, occupation: 'smith', placeId: 'gone' }], places: [] });
  await waitFor(() => row('Mara'));
  expect(within(row('Mara')).getByText('smith')).toBeTruthy();
  expect(within(row('Mara')).queryByText('gone')).toBeNull();
  await press('Edit Mara');
  expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Place' }).selectedOptions[0]!.text).toBe('No place');
});

it('links a person to everyone else once, and never to themselves', async () => {
  showSteading('residents', { residents: [MARA], neighbors: [DEWI] });
  await press('Edit Mara');
  await press('Add relationship');
  expect(screen.getByRole('button', { name: /Fill the empty one first/ })).toBeTruthy();
  const linked = () => screen.getAllByRole('combobox', { name: /linked character$/ });
  const options = () =>
    linked().map((s) =>
      within(s)
        .getAllByRole('option')
        .map((o) => o.textContent),
    );
  expect(options()[0]).not.toContain('Mara');
  await userEvent.selectOptions(linked()[0]!, 'neighbor::b');
  await type('Relationship 1 type', 'rival');
  await press('Add relationship');
  const [first, second] = options();
  expect(first).toContain('Dewi');
  expect(second).not.toContain('Dewi');
  await userEvent.selectOptions(linked()[1]!, 'pc::fox');
  expect(screen.getByRole('button', { name: /Nobody is left/ })).toBeTruthy();
  await press('Remove relationship 2');
  await press('Save NPC');
  expect(now().residents![0]!.relationships).toEqual([{ id: expect.any(String), type: 'rival', targetId: 'b', targetKind: 'neighbor' }]);
});

it('shows only the people linked to one person', async () => {
  const link = { id: 'r', type: 'mother', targetId: 'b', targetKind: 'resident' as const };
  const start: SteadingData = { residents: [{ ...MARA, relationships: [link] }, DEWI, { id: 'c', name: 'Bryn' }] };
  const page = (id: string) => (
    <Suspense>
      <Harness sections={steading.sheet} id={id} start={start} />
    </Suspense>
  );
  render(
    <MemoryRouter>
      <ToastProvider Entry={ToastEntry}>
        <RecordsContext value={PARTY}>
          {page('npcs')}
          {page('residents')}
        </RecordsContext>
      </ToastProvider>
    </MemoryRouter>,
  );
  await waitFor(() => row('Bryn'));
  await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Filter NPCs by relationship' }), 'b');
  expect(row('Bryn')).toBeUndefined();
  expect(row('Mara')).toBeTruthy();
  await press('Clear filter');
  expect(row('Bryn')).toBeTruthy();
});

it('stores the whole list of places with the first change', async () => {
  showSteading('places', {});
  await press('Add place');
  await type('Name *', 'Mill');
  await press('Save place');
  expect(now().places).toHaveLength(7);
  expect(now().places![0]!.id).toBe('place-the-stone');
});

it('adds an own improvement, and a completed one is a resource', async () => {
  showSteading('improvements', {});
  await press('Add improvement');
  await type('Improvement name', 'Bath house');
  await userEvent.click(screen.getByLabelText('Completed'));
  await userEvent.click(screen.getByLabelText('Resource'));
  expect(now().gmImprovements).toMatchObject([{ title: 'Bath house', completed: true, category: 'resource' }]);
});

// Harnessing the Stream (Book 1, p. 157): a box keeps the key that it always had, and "uphill" alone must not read back as the reservoir too.
it('saves each box of an improvement on its own key', async () => {
  showSteading('improvements', {});
  await userEvent.click(screen.getByLabelText(/^A series of aqueducts/));
  expect(now().improvements).toEqual({ 'harnessing-the-stream__req__b1i1__0': true });
  await userEvent.click(screen.getByLabelText(/^A series of aqueducts/));
  await userEvent.click(screen.getByLabelText('Some method of making water flow uphill'));
  const { improvements } = now();
  expect(parseSteading({ improvements })!.improvements).toEqual(improvements);
  expect(Object.values(improvements!).filter(Boolean)).toHaveLength(1);
});

it('removes an item of the book by its text, and Undo keeps an item removed after it', async () => {
  showSteading('fortifications', {});
  await press('Remove Some bows');
  await press('Remove Village militia');
  expect(now().removedFixedItems).toEqual(['Some bows', 'Village militia']);
  await userEvent.click(screen.getAllByRole('button', { name: 'Undo' })[0]!);
  expect(now().removedFixedItems).toEqual(['Village militia']);
});

const BLIGHT: Threat = {
  id: 't1',
  name: 'The Blight',
  type: 'affliction',
  tracker: 'homefront',
  instinct: 'to spread',
  portents: [
    { id: 'p1', text: 'Crops fail', done: true },
    { id: 'p2', text: 'Famine', done: false },
  ],
};
const WOLVES: Threat = { id: 't2', name: 'Wolves', type: 'beast', tracker: 'nearby' };

it('says that there are no threats yet, and adds one with a type and a tracker', async () => {
  showThreats();
  await screen.findByText(/No threats yet/);
  await press('Add threat');
  await type('Name *', 'Wolves');
  await pick('Type', 'beast');
  await pick('Tracker', 'distant');
  await press('Save threat');
  expect(threats()).toEqual([{ id: expect.any(String), name: 'Wolves', type: 'beast', tracker: 'distant' }]);
  await press('Add threat');
  expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Name *' }).value).toBe('');
});

it('shows the type, the instinct and the next portent of a closed threat', async () => {
  showThreats(BLIGHT);
  expect(await screen.findByRole('button', { name: /^The Blight Affliction ?to spread ?Next: Famine$/ })).toBeTruthy();
});

it('changes one threat, and shows the moves of its new type', async () => {
  showThreats(BLIGHT, WOLVES);
  await press(/^Wolves/);
  await type('Instinct', 'to hunt');
  await pick('Type', 'villain');
  await pick('Tracker', 'distant');
  expect(threats()).toEqual([BLIGHT, { ...WOLVES, instinct: 'to hunt', type: 'villain', tracker: 'distant' }]);
  expect(within(screen.getByRole('list', { name: 'Distant' })).getByText('Threat moves')).toBeTruthy();
});

it('changes, checks and removes a portent by its ID, and stops at ten', async () => {
  showThreats(BLIGHT);
  await press(/^The Blight/);
  await userEvent.click(screen.getByLabelText('Portent 2 happened'));
  await type('Text of portent 2', '!');
  await press('Remove Portent 1');
  expect(threats()[0]!.portents).toEqual([{ id: 'p2', text: 'Famine!', done: true }]);
  for (let i = 0; i < 9; i++) await press('Add portent');
  expect(screen.getByRole<HTMLButtonElement>('button', { name: /^Add portent/ }).disabled).toBe(true);
});

it('crosses a threat off, restores it, and Undo brings a removed one back', async () => {
  showThreats(BLIGHT, WOLVES);
  await press(/^Wolves/);
  await press('Cross off Wolves');
  await press('Crossed off (1)');
  expect(within(screen.getByRole('list', { name: 'Crossed off' })).getByRole('button', { name: /^Wolves/ })).toBeTruthy();
  await press(/^Wolves/);
  await press('Restore Wolves');
  expect(within(screen.getByRole('list', { name: 'Nearby' })).getByRole('button', { name: /^Wolves/ })).toBeTruthy();
  await press('Remove Wolves');
  expect(threats()).toEqual([BLIGHT]);
  await press('Undo');
  expect(threats()).toHaveLength(2);
});
