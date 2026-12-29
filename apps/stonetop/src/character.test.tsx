import { Suspense, useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act as settle, render, screen, waitFor, within } from '@testing-library/react';
import { z } from 'zod';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ToastEntry, ToastProvider } from '@dice-jar/browser';
import { useSectionProps } from '@dice-jar/app';
import { firestoreMockModule } from '@/test/firestoreMock';
import type { CharacterData, PlaybookFeatures, PlaybookType } from '@/model';

const payBurn = vi.hoisted(() => vi.fn<(g: string, id: string, shown: string) => Promise<void>>());
vi.mock('firebase/app', () => ({ initializeApp: () => ({}) }));
vi.mock('firebase/firestore', () => firestoreMockModule());
vi.mock('@/lib/payBurn', () => ({ payBurn }));

import view, { type Sheet } from './character';

type Act = { label: string; detail?: string; total?: number; tone?: string; log?: Record<string, unknown> };
const ANY = z.custom<never>(() => true);
let saved: Sheet;
let acts: Act[];
function Harness({ ids, start }: { ids: string[]; start: Sheet }) {
  const [record, setRecord] = useState(start);
  saved = record;
  const up = (change: (next: Sheet) => void) =>
    setRecord((now) => {
      const next = structuredClone(now);
      change(next);
      return next;
    });
  const props = useSectionProps<Sheet>(ANY, record, up, (x) => void acts.push(x as Act));
  return ids.map((id) => {
    const { Body } = view.sheet.find((s) => s.id === id && (s.when?.(start) ?? true))!;
    return <Body key={id} {...props} />;
  });
}
const show = (ids: string | string[], playbook: PlaybookType, data: CharacterData = {}, hash = '') =>
  render(
    <MemoryRouter initialEntries={[hash]}>
      <ToastProvider Entry={ToastEntry}>
        <Suspense>
          <Harness ids={[ids].flat()} start={{ id: 'c', name: 'Wren', playbook, level: 1, data }} />
        </Suspense>
      </ToastProvider>
    </MemoryRouter>,
  );
const now = () => saved.data;
const features = () => now().playbookFeatures as PlaybookFeatures;

const box = (name: string | RegExp) => screen.findByRole<HTMLInputElement>('textbox', { name });
const mark = (name: string | RegExp) => screen.findByRole<HTMLInputElement>('checkbox', { name });
const press = async (name: string | RegExp) => userEvent.click(await screen.findByRole('button', { name }));
const type = async (name: string | RegExp, text: string) => userEvent.type(await box(name), text);
const fill = async (name: string, text: string) => {
  const field = await box(name);
  await userEvent.clear(field);
  await userEvent.type(field, text);
  await userEvent.tab();
};
const undo = () => press('Undo');
/** The card of one move. */
const card = async (name: string | RegExp) => {
  const title = await screen.findByText(name);
  return within(title.closest<HTMLElement>('.move')!);
};
/** Dice that fall as told. */
const dice = (...faces: number[]) => {
  let i = 0;
  vi.spyOn(Math, 'random').mockImplementation(() => (faces[i++ % faces.length]! - 1) / 6 + 0.001);
};
const mode = (move: Awaited<ReturnType<typeof card>>, name: string) => move.getByRole('radio', { name });
const last = () => acts.at(-1)!;
const missing = (id: string) => view.sheet.find((s) => s.id === id)!.missing!(saved);

beforeEach(() => {
  acts = [];
  payBurn.mockReset().mockResolvedValue();
});
afterEach(() => vi.restoreAllMocks());

// ---- Stats
const STATS = { statStr: '2', statDex: '1', statInt: '1', statWis: '0', statCon: '0', statCha: '-1', statXp: '0', statLevel: '1' };

it('keeps each number as text, and an empty stat is not 0', async () => {
  show('stats', 'judge', { statXp: '0', statLevel: '1' });
  expect((await box('Strength')).value).toBe('');
  expect(missing('stats')).toBe('All stat fields must be filled in before play.');
  await fill('Strength', '1');
  expect(now().statStr).toBe('1');
});

it('stops a stat at +2, and at +3 with Superior Stat (Book 1, pp. 52, 106-107)', async () => {
  const { unmount } = show('stats', 'judge', STATS);
  await fill('Strength', '3');
  expect((await box('Strength')).value).toBe('2');
  unmount();
  show('stats', 'judge', { ...STATS, typeMoves: { 'judge-superior-stat': true } });
  await fill('Strength', '3');
  expect(now().statStr).toBe('3');
});

it('shows a stored stat above the cap with a warning, and does not change it', async () => {
  show('stats', 'judge', { ...STATS, statStr: '3' });
  expect((await box('Strength')).value).toBe('3');
  expect(screen.getByText(/A stat is above \+2/)).toBeTruthy();
});

it('says when the character can level up: 6 + 2 for each level', async () => {
  const { unmount } = show('stats', 'judge', { ...STATS, statXp: '7' });
  expect(await screen.findByText('Need 8 XP to reach level 2 (7/8).')).toBeTruthy();
  unmount();
  show('stats', 'judge', { ...STATS, statXp: '8' });
  expect(await screen.findByText(/Ready to level up! Spend 8 XP/)).toBeTruthy();
});

it('locks a debility that a consequence gave', async () => {
  show('stats', 'judge', { ...STATS, debilityMiserableLocked: true });
  const locked = await mark(/miserable.*permanent/);
  expect([locked.checked, locked.disabled]).toEqual([true, true]);
  await userEvent.click(await mark(/weakened/));
  expect(now().debilityWeakened).toBe(true);
});

it('raises the damage and the HP of the Would-Be Hero (Potential for Greatness)', async () => {
  const levels = { 'wbh-potential-for-greatness': { 'pfg-hp': 1, 'pfg-damage': 2 } };
  show('stats', 'would-be-hero', { ...STATS, typeMoveCheckListLevels: levels });
  expect(await screen.findByText('d8')).toBeTruthy();
});

// ---- Rolls. Clash rolls +STR (Book 1, p. 214).
const clash = async (data: CharacterData = {}) => {
  show('moves', 'judge', { ...STATS, statXp: '8', ...data });
  await press('Basic Moves');
  return card('Clash');
};
const roll = async (move: Awaited<ReturnType<typeof card>>) => userEvent.click(move.getByRole('button', { name: 'Roll +STR' }));

it('rolls 2d6 and the stat, and says the band', async () => {
  dice(3, 4);
  await roll(await clash());
  expect(last()).toMatchObject({ label: 'Clash', total: 9, tone: 'partial', log: { stat: 'STR', dice: [3, 4], mod: 2, mode: 'normal' } });
});

it('adds the adjustment, from -9 to +9', async () => {
  dice(3, 4);
  const move = await clash();
  const less = move.getByRole<HTMLButtonElement>('button', { name: 'Decrease Adjustment' });
  for (let i = 0; i < 9; i++) await userEvent.click(less);
  expect(less.disabled).toBe(true);
  await roll(move);
  expect(last()).toMatchObject({ total: 0, log: { mod: -7 } });
});

it('reads the same dice again, keeps the third die, and changes the same line of the log', async () => {
  dice(3, 4, 6, 1);
  const move = await clash();
  await roll(move);
  await userEvent.click(mode(move, 'Advantage'));
  expect(last()).toMatchObject({ total: 12, log: { mode: 'adv', dice: [3, 4, 6] } });
  await userEvent.click(mode(move, 'Normal'));
  expect(last()).toMatchObject({ total: 9, log: { dice: [3, 4] } });
  await userEvent.click(mode(move, 'Disadvantage'));
  expect(last()).toMatchObject({ total: 9, log: { mode: 'dis', dice: [3, 4, 6] } });
  expect(new Set(acts.map((a) => a.log!['id'])).size).toBe(1);
});

it('gives a marked debility disadvantage, and advantage cancels it', async () => {
  dice(3, 4, 6);
  const move = await clash({ debilityWeakened: true });
  await roll(move);
  expect(last()).toMatchObject({ total: 9, log: { mode: 'dis', dice: [3, 4, 6] } });
  expect(move.getByText('Debility: disadvantage.')).toBeTruthy();
  await userEvent.click(mode(move, 'Advantage'));
  expect(last()).toMatchObject({ log: { mode: 'normal' } });
  expect(move.getByText('Advantage cancels your debility.')).toBeTruthy();
});

it('burns once for each roll: the XP goes first, and the +1 stays with advantage (Book 1, p. 231)', async () => {
  dice(3, 3, 6, 6, 6, 6);
  const move = await clash({ statStr: '0' });
  await roll(move);
  let paid = () => {};
  payBurn.mockReturnValueOnce(new Promise<void>((done) => (paid = done)));
  await press(/^Burn Brightly/);
  expect(screen.getByRole<HTMLButtonElement>('button', { name: /^Burn Brightly/ }).disabled).toBe(true);
  expect(mode(move, 'Advantage').matches(':disabled')).toBe(true);
  const again = move.getByRole<HTMLButtonElement>('button', { name: /^Roll \+STR/ });
  expect(again.disabled).toBe(true); // a new roll would get lost
  expect(acts).toHaveLength(1); // no bonus before the payment
  await settle(async () => paid());
  expect(payBurn).toHaveBeenCalledExactlyOnceWith('', 'c', '8');
  expect(last()).toMatchObject({ total: 7, log: { burned: true } });
  expect(screen.queryByRole('button', { name: /^Burn Brightly/ })).toBeNull();
  await userEvent.click(mode(move, 'Advantage'));
  expect(last()).toMatchObject({ total: 10, log: { mode: 'adv', burned: true } });
  await roll(move);
  expect(last().log).toMatchObject({ burned: false });
  expect(screen.getByRole('button', { name: /^Burn Brightly/ })).toBeTruthy();
});

it('gives nothing when the payment fails, and can try again', async () => {
  dice(3, 3);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await roll(await clash());
  payBurn.mockRejectedValueOnce(new Error('offline'));
  await press(/^Burn Brightly/);
  expect(await screen.findByText('The XP was not paid. Try again.')).toBeTruthy();
  expect(acts).toHaveLength(1);
  await press(/^Burn Brightly/);
  expect(last()).toMatchObject({ total: 9 });
});

it('does not burn with too few XP', async () => {
  dice(3, 3);
  await roll(await clash({ statXp: '7' }));
  expect(screen.queryByRole('button', { name: /^Burn Brightly/ })).toBeNull();
});

it('has a button for each stat of a move with a choice', async () => {
  show('moves', 'judge', STATS);
  await press('Basic Moves');
  const move = await card('Defy Danger');
  expect(move.getAllByRole('button', { name: /^Roll \+/ })).toHaveLength(6);
  await userEvent.click(move.getByRole('button', { name: 'Roll +CHA' }));
  expect(last().log).toMatchObject({ stat: 'CHA', mod: -1 });
});

// ---- Moves of the playbook
it('has the starting moves and the moves of the background on and locked', async () => {
  show('moves', 'blessed', { background: 'vessel' });
  const given = await mark(/Danu's Grasp.*Required by your background/);
  expect([given.checked, given.disabled]).toEqual([true, true]);
  const start = screen.getAllByRole<HTMLInputElement>('checkbox', { name: /Starting move/ });
  expect(start.every((x) => x.checked && x.disabled)).toBe(true);
});

it('says why a move is locked, and a picked move can always go', async () => {
  show('moves', 'fox', { typeMoves: { 'fox-parry-riposte': true } });
  const locked = await mark(/Pants on Fire.*Requires Level 6\+/);
  expect([locked.checked, locked.disabled]).toEqual([false, true]);
  const picked = screen.getAllByRole<HTMLInputElement>('checkbox', { checked: true }).find((x) => !x.disabled)!;
  await userEvent.click(picked);
  expect(Object.values(now().typeMoves!)).toEqual([false]);
});

it('excludes the other starting move at level 1 only', async () => {
  const { unmount } = show('moves', 'fox', { typeMoves: { 'fox-ambush': true } });
  expect((await mark(/^Skill at Arms.*Conflicts with Ambush/)).disabled).toBe(true);
  unmount();
  show('moves', 'fox', { statLevel: '2', typeMoves: { 'fox-ambush': true } });
  expect((await mark(/^Skill at Arms/)).disabled).toBe(false);
});

it('puts the picked moves first, then goes by name, and can hide the others', async () => {
  show('moves', 'fox', { typeMoves: { 'fox-skill-at-arms': true } });
  const names = async () => {
    await screen.findByRole('checkbox', { name: /^Skill at Arms/ });
    return [...document.querySelectorAll('.move__head > .choice')].map((x) => x.textContent!.trim());
  };
  const [first, ...rest] = await names();
  expect(first).toMatch(/^Skill at Arms/);
  expect(rest).toEqual([...rest].sort((a, b) => a.localeCompare(b)));
  await userEvent.click(screen.getByRole('checkbox', { name: 'Selected only' }));
  expect(await names()).toEqual([first]);
});

it('has a roll only for a move that the character has', async () => {
  show('moves', 'fox', {});
  expect((await card('Ambush')).queryByRole('button', { name: 'Roll +DEX' })).toBeNull();
  await userEvent.click(await mark(/^Ambush/));
  expect((await card('Ambush')).getByRole('button', { name: 'Roll +DEX' })).toBeTruthy();
});

it('stores each box of a move that repeats as one bit', async () => {
  show('moves', 'blessed', { statLevel: '8', typeMoves: { 'blessed-improved-stat': true }, typeMoveTakes: { 'blessed-improved-stat': 1 } });
  const move = await card('Improved Stat');
  await userEvent.click(move.getByRole('checkbox', { name: 'Take 3' }));
  expect(now().typeMoveTakes).toEqual({ 'blessed-improved-stat': 3 });
  await userEvent.click(move.getByRole('checkbox', { name: 'Take 2' }));
  expect(now().typeMoveTakes).toEqual({ 'blessed-improved-stat': 2 });
});

it('stores the level of a tracked mark, and has as many marks as levels', async () => {
  show('moves', 'would-be-hero', { statLevel: '2', typeMoveCheckListLevels: { 'wbh-potential-for-greatness': { 'pfg-stat-1': 1 } } });
  await userEvent.click(await mark(/^Increase your max HP by 4 \(at level ___\)/));
  expect(now().typeMoveCheckListLevels!['wbh-potential-for-greatness']).toEqual({ 'pfg-stat-1': 1, 'pfg-hp': 2 });
  expect((await mark(/^Increase your damage die/)).disabled).toBe(true);
  await userEvent.click(await mark(/^Increase your max HP by 4 \(at level 2\)/));
  expect(now().typeMoveCheckListLevels!['wbh-potential-for-greatness']).toEqual({ 'pfg-stat-1': 1 });
});

it('has a check on and locked that comes from the background', async () => {
  show('moves', 'seeker', { background: 'patriot', typeMoves: { 'seeker-well-versed': true } });
  const move = await card('Well Versed');
  const given = move.getAllByRole<HTMLInputElement>('checkbox', { checked: true }).filter((x) => x.disabled);
  expect(given.length).toBeGreaterThan(0);
});

it('adds an own move with a roll, and Undo brings a removed one back', async () => {
  show('moves', 'fox', {});
  await press('Custom Moves');
  const add = await screen.findByRole<HTMLButtonElement>('button', { name: /^Add move/ });
  await type('Move name', 'Whistle');
  await type(/^Move text/, '   ');
  expect(add.disabled).toBe(true);
  await type(/^Move text/, 'When you whistle, roll +CHA.{Enter}Loud.');
  await userEvent.click(add);
  expect(now().customMoves).toEqual([{ id: expect.any(String), name: 'Whistle', text: 'When you whistle, roll +CHA.\nLoud.' }]);
  expect((await box('Move name')).value).toBe('');
  expect(screen.getByRole('button', { name: 'Roll +CHA' })).toBeTruthy();
  await press('Remove Whistle');
  expect(now().customMoves).toEqual([]);
  await undo();
  expect(now().customMoves).toHaveLength(1);
});

it('sorts the picked invocations first', async () => {
  show('invocations', 'lightbearer', {});
  await userEvent.click(await mark(/^Moth to a Flame/));
  expect(Object.values(features().lightbearerInvocations!)).toEqual([true]);
  expect(document.querySelector('.move__head > .choice')!.textContent).toMatch(/^Moth to a Flame/);
});

// ---- The parts of a playbook
it('takes the dot for a new invocation from the tab once the player opens it, until the next level', async () => {
  const { unmount } = show('invocations', 'lightbearer', { statLevel: '2' });
  await mark(/^Moth to a Flame/);
  expect(missing('invocations')).toBe('New Invocation available');
  unmount();
  show('invocations', 'lightbearer', { statLevel: '2' }, '#invocations');
  await mark(/^Moth to a Flame/);
  await waitFor(() => expect(features().lightbearerInvocationsBadgeDismissedAt).toBe(2));
  expect(missing('invocations')).toBe(false);
});

it('clears the choices with a new background, and Undo brings both back', async () => {
  show('background', 'blessed', { background: 'initiate', backgroundChoices: ['seren'] });
  await userEvent.click(await screen.findByRole('radio', { name: /^Vessel/ }));
  expect(now()).toMatchObject({ background: 'vessel', backgroundChoices: [] });
  await undo();
  expect(now()).toMatchObject({ background: 'initiate', backgroundChoices: ['seren'] });
});

it('has no Undo when a new background had nothing to clear', async () => {
  show('background', 'blessed', { background: 'initiate' });
  await userEvent.click(await screen.findByRole('radio', { name: /^Vessel/ }));
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
});

it('takes an instinct of the book or an own one, also the older name of an own one', async () => {
  show('instinct', 'fox', { instinct: 'custom', instinctCustom: 'To nap' });
  expect((await box('Own instinct')).value).toBe('To nap');
  await userEvent.click(screen.getAllByRole('radio')[0]!);
  expect(now().instinctCustom).toBe('');
  await userEvent.click(screen.getByRole('radio', { name: 'Custom…' }));
  await type('Own instinct', 'X');
  expect(now()).toMatchObject({ instinct: '__custom__', instinctCustom: 'X' });
});

it('makes the instinct read only while an insert or an arcanum replaces it', async () => {
  const playbookFeatures = { revenantInstinct: 'denial' };
  const { unmount } = show('instinct', 'fox', { inserts: ['Revenant'], playbookFeatures });
  expect(await screen.findByText('Replaced by your Revenant instinct')).toBeTruthy();
  expect(screen.queryAllByRole('radio')).toEqual([]);
  unmount();
  show('instinct', 'fox', { inserts: [], playbookFeatures }); // the insert is gone, its answers stay
  expect((await screen.findAllByRole<HTMLInputElement>('radio'))[0]!.disabled).toBe(false);
});

it('takes a look of the book on each line, or an own one', async () => {
  show('appearance', 'fox', {});
  await userEvent.click((await screen.findAllByRole('radio'))[1]!);
  expect(Object.keys(now().appearance!)).toEqual(['0']);
  await userEvent.click(await mark('Custom'));
  await type('Custom appearance', 'Tall');
  expect(now().appearanceCustom).toBe('Tall');
  expect(screen.getAllByRole<HTMLInputElement>('radio')[0]!.disabled).toBe(true);
  await userEvent.click(await mark('Custom'));
  expect(now().appearanceCustom).toBe('');
});

it('has nothing missing in the appearance with an own look, or with one look on each line', () => {
  const { missing } = view.sheet.find((x) => x.id === 'appearance')!;
  const says = (data: CharacterData) => !!missing!({ playbook: 'fox', data } as Sheet);
  expect(says({ appearance: { 0: 'a' } })).toBe(true);
  expect(says({ appearanceCustom: 'Tall' })).toBe(false);
  expect(says({ appearance: { 0: 'a', 1: 'b', 2: 'c', 3: 'd' } })).toBe(false);
});

it('stores the origin and the answers of the first session', async () => {
  show(['origin', 'introductions'], 'fox', {});
  await userEvent.click((await screen.findAllByRole('radio'))[0]!);
  expect(now().placeOfOrigin).toBeTruthy();
  await type('Your answer to introduction 2', 'A');
  expect(now().introductionAnswers).toEqual({ 'step-2': 'A' });
  await userEvent.click(screen.getAllByRole('checkbox')[0]!);
  expect(Object.values(now().introductionQuestions!)).toEqual([true]);
});

it('opens the Followers insert with a dog, once', async () => {
  show('possessions', 'blessed', {});
  const dogs = await mark(/^Mastiffs/);
  await userEvent.click(dogs);
  await userEvent.click(dogs);
  await userEvent.click(dogs);
  expect(now().inserts).toEqual(['Followers']);
});

it('stops at the number of special possessions', async () => {
  show('possessions', 'fox', {});
  for (let i = 0; i < 2; i++)
    await userEvent.click(screen.getAllByRole<HTMLInputElement>('checkbox', { checked: false }).find((x) => !x.disabled)!);
  const free = screen.getAllByRole<HTMLInputElement>('checkbox', { checked: false }).filter((x) => !x.disabled);
  expect(free.filter((x) => x.closest('.possession')!.firstElementChild!.contains(x))).toEqual([]);
});

it('gives the sacred pouch one trait, and one more for each Big Magic', async () => {
  show('pouch', 'blessed', { playbookFeatures: { sacredPouchTrait: 'never found' } as PlaybookFeatures });
  const traits = await screen.findByRole('group', { name: 'Traits of the pouch' });
  await userEvent.click(within(traits).getAllByRole('checkbox')[0]!);
  const open = () =>
    within(traits)
      .getAllByRole<HTMLInputElement>('checkbox')
      .filter((x) => !x.disabled);
  expect(open()).toHaveLength(1);
});

it('checks a list of a playbook, and stores its answers', async () => {
  show('foxTallTales', 'fox', {});
  await userEvent.click((await screen.findAllByRole<HTMLInputElement>('checkbox')).find((x) => !x.disabled)!);
  expect(Object.values(features().foxTallTales!)).toEqual([true]);
});

// ---- Things
it('counts the load, the uses and the copies', async () => {
  const load = () => document.querySelector('.load-now')!.textContent; // the diamond is a drawing
  show(['inventory', 'small'], 'fox', {});
  await userEvent.click(await mark(/^Mess kit/));
  await userEvent.click(await mark(/^Sledge/));
  await waitFor(() => expect(load()).toBe('3  — light load'));
  await userEvent.click(await mark(/^Awl/));
  await press('Increase Awl: how many');
  expect(now().inventorySmallCounts).toEqual({ awl: 2 });
  await userEvent.click(await mark(/^Awl/));
  expect(now().inventorySmallCounts).toEqual({ awl: 1 });
  await press('Add possession');
  await type('What it is', 'Drum');
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Weight' }), '2');
  await userEvent.click(await mark('Carried'));
  expect(now().inventoryPossessions).toEqual([{ checked: true, text: 'Drum', weight: 2 }]);
  expect(load()).toBe('5  — normal load');
  await press('Remove Possession 1');
  await undo();
  expect(now().inventoryPossessions).toHaveLength(1);
});

// ---- Crew (Book 1, the Marshal)
it('needs both the move and its check for a bonus of the crew, and the background can give the move', async () => {
  const typeMoveCheckList = { 'marshal-veteran-crew': { 'marshal-vc-hp': true, 'marshal-vc-damage': true } };
  const { unmount } = show('crew', 'marshal', { typeMoveCheckList });
  expect(await screen.findByText('d6')).toBeTruthy(); // the move is gone, its checks are not
  unmount();
  show('crew', 'marshal', { typeMoveCheckList, background: 'scion' });
  expect(await screen.findByText('d8')).toBeTruthy();
  expect(screen.getByText('Max [8]')).toBeTruthy();
});

it('locks the tag of the background and does not count it, and warns about too many', async () => {
  show('crew-tags', 'marshal', {
    background: 'luminary',
    playbookFeatures: { crewTags: { devoted: true, archers: true, brave: true, hardy: true } },
  });
  const given = await mark(/^devoted/);
  expect([given.checked, given.disabled]).toEqual([true, true]);
  expect(screen.getByText('1 too many tags selected.')).toBeTruthy();
  for (const tag of ['archers', 'brave']) await userEvent.click(await mark(tag));
  expect(screen.queryByText(/too many tags/)).toBeNull();
  await userEvent.click(await mark('cunning'));
  expect((await mark('archers')).disabled).toBe(true); // two are picked, and the given one is not one of them
});

it('checks an own item of the crew when it gets text', async () => {
  show(['crew-inventory', 'crew-people'], 'marshal', {});
  await type('Own item 2', 'R');
  expect((await mark('Carry own item 2')).checked).toBe(true);
  expect(features().crewCustomItems![1]).toEqual({ text: 'R', checked: true });
  await userEvent.clear(await box('Own item 2'));
  expect(features().crewCustomItems![1]).toEqual({ text: '', checked: false });
  await type('Individual 3', 'M');
  expect(features().crewIndividuals![2]).toMatchObject({ name: 'M' });
});

it('counts supplies for each person of the crew: 4 + Prosperity', async () => {
  show('crew-inventory', 'marshal', { playbookFeatures: { crewInventoryChecked: { supplies: true } } });
  const more = await screen.findByRole<HTMLButtonElement>('button', { name: 'Increase Supplies, individual 1' });
  for (let i = 0; i < 4; i++) await userEvent.click(more);
  expect(features().crewSuppliesUses![0]).toBe(4);
  expect(more.disabled).toBe(true);
});

// ---- Companion and initiates
it('gives the animal the numbers of its type, and keeps its options apart', async () => {
  show(['animal-type', 'animal-loyal'], 'ranger', {});
  await userEvent.click(await screen.findByRole('radio', { name: /^Bird/i }));
  expect(features()).toMatchObject({ animalType: 'bird', animalHp: '5', animalArmor: '1', animalDamage: 'd4' });
  const options = await screen.findByRole('group', { name: 'Options of the bird' });
  await userEvent.click(within(options).getAllByRole('checkbox')[0]!);
  expect(Object.keys(features().animalTypePicks!)[0]).toMatch(/^bird:/);
  const bird = within(options.closest('fieldset')!); // the other types wait
  await userEvent.type(bird.getByRole('textbox', { name: 'Own option: what it is' }), 'X');
  await userEvent.click(bird.getByRole('checkbox', { name: 'Own option' }));
  expect(features()).toMatchObject({ animalTypeCustom: { bird: 'X' }, animalTypeCustomChecked: { bird: true } });
  dice(3, 4);
  await press('Roll +nothing'); // Loyal to the End (Book 1, p. 143)
  expect(last()).toMatchObject({ total: 7 });
});

it('has the initiates of the background only', async () => {
  const sections = view.sheet.find((s) => s.id === 'initiate-seren')!;
  const blessed = (background: string): Sheet => ({
    id: 'c',
    name: '',
    playbook: 'blessed',
    level: 1,
    data: { background, backgroundChoices: ['seren'] },
  });
  expect([sections.when!(blessed('initiate')), sections.when!(blessed('vessel'))]).toEqual([true, false]);
  show('initiate-seren', 'blessed', { background: 'initiate', backgroundChoices: ['seren'] });
  await press('Increase Loyalty');
  expect(features().initiateLoyalty).toEqual({ seren: 1 });
  await fill('HP (max 3)', '2');
  expect(features().initiateHp).toEqual({ seren: '2' });
});

// ---- Inserts and followers
it('adds an insert and removes it after a question, and the followers go with it', async () => {
  const playbookFeatures = { followers: [{ id: 'f', name: 'Bran' }] } as PlaybookFeatures;
  show(['inserts', 'Followers', 'unknown'], 'fox', { inserts: ['Followers', 'New thing'], playbookFeatures });
  expect(await screen.findByText(/^This version cannot show the insert/)).toBeTruthy();
  await press('Add an insert');
  await userEvent.click(await screen.findByRole('radio', { name: 'Ghost' }));
  await press('Add');
  await press('Remove Followers');
  expect(await screen.findByText(/All followers and their data will be permanently lost/)).toBeTruthy();
  await press('Cancel');
  expect(now().inserts).toEqual(['Followers', 'New thing', 'Ghost']);
  await press('Remove Followers');
  await press('Yes');
  expect(now().inserts).toEqual(['New thing', 'Ghost']);
  expect(features().followers).toBeUndefined();
});

it('changes a follower that has no ID yet, and keeps the others', async () => {
  show('Followers-list', 'fox', {
    inserts: ['Followers'],
    playbookFeatures: { followers: [{ name: 'Bran' }, { id: 'b', name: 'Cara' }] } as never,
  });
  await userEvent.type((await screen.findAllByRole('textbox', { name: 'Name' }))[0]!, 'o');
  expect(features().followers!.map((f) => f.name)).toEqual(['Brano', 'Cara']);
  await userEvent.click(screen.getAllByRole('button', { name: 'Increase Loyalty' })[1]!);
  expect(features().followers![1]!.loyalty).toBe(1);
  await userEvent.type(screen.getAllByRole('textbox', { name: 'Own item 4' })[0]!, 'X');
  expect(features().followers![0]!.gear![3]).toMatchObject({ text: 'X', weight: 2 });
  await userEvent.click(screen.getAllByRole('checkbox', { name: 'Carry own item 4' })[0]!);
  expect(features().followers![0]!.gear![3]!.checked).toBe(true);
  await press('Add Follower');
  expect(features().followers).toHaveLength(3);
});

it('opens a consequence of the Revenant with the one before it, and takes one appetite', async () => {
  show('Revenant-consequences', 'fox', { inserts: ['Revenant'] });
  expect((await mark(/^UNSTABLE/i)).disabled).toBe(true);
  await userEvent.click(await mark(/^BREAKDOWN/i));
  expect((await mark(/^UNSTABLE/i)).disabled).toBe(false);
  await userEvent.click(await mark(/^STRANGE APPETITES/i));
  const appetites = within(await screen.findByRole('radiogroup', { name: /^Strange Appetites/ }));
  for (const x of appetites.getAllByRole('radio').slice(0, 2)) await userEvent.click(x);
  expect(Object.keys(features().revenantConsequences!).filter((k) => k.startsWith('appetite:'))).toHaveLength(1);
});

// ---- Arcana
it('adds a minor arcanum once, unlocks its move, and Undo brings a removed one back', async () => {
  show('arcana', 'fox', {});
  expect(await screen.findByText(/^No minor arcana yet/)).toBeTruthy();
  await press('Add Minor Arcanum');
  await userEvent.click(await screen.findByRole('radio', { name: /^A small, strange book/ }));
  await press('Add');
  expect(screen.queryByText("Old Mother's Wine")).toBeNull();
  await press('Add Minor Arcanum');
  expect(screen.queryByRole('radio', { name: /^A small, strange book/ })).toBeNull();
  await press('Cancel');
  await userEvent.click(await mark(/^…need help from a Fae poet/)); // one of the two is enough
  expect(screen.getByText("Old Mother's Wine")).toBeTruthy();
  await press('Increase Lost memories');
  expect(now().arcanaMinor![0]).toMatchObject({ id: '3', trackerValue: 1 });
  await press('Remove A small, strange book');
  expect(now().arcanaMinor).toEqual([]);
  await undo();
  expect(now().arcanaMinor![0]).toMatchObject({ id: '3', trackerValue: 1 });
});

it('keeps the move of a minor arcanum locked until each requirement is met', async () => {
  show('arcana', 'fox', { arcanaMinor: [{ id: '4', requirementsChecked: {} }] as never });
  for (const need of [/^…you must have some talent/, /^…it will take weeks/]) await userEvent.click(await mark(need));
  expect(screen.queryByText("Aalz Galt's Sudden Sinkhole")).toBeNull();
  await userEvent.click(await mark(/^…you risk lasting harm/));
  expect(screen.getByText("Aalz Galt's Sudden Sinkhole")).toBeTruthy();
});

const ORB = { id: 'staff-of-the-lidless-orb', marksValue: 0, mysteryMovesChecked: {}, consequencesMarked: {} };
it('unlocks the back of a major arcanum with its marks, and it stays open', async () => {
  show('arcana', 'seeker', { arcanaMajor: [{ ...ORB, marksValue: 2 }] }, '#arcana&major');
  expect(await screen.findByText('See Through the Lidless Orb')).toBeTruthy(); // its first move is there at once
  expect(screen.queryByText('Power of the Lidless Orb')).toBeNull();
  await press('Increase Staff of the Lidless Orb: marks');
  expect(screen.getByText('Power of the Lidless Orb')).toBeTruthy();
  await press('Decrease Staff of the Lidless Orb: marks');
  expect(screen.getByText('Power of the Lidless Orb')).toBeTruthy();
});

it('locks a debility with a consequence, and the mark above it takes both back', async () => {
  show('arcana', 'seeker', { arcanaMajor: [{ ...ORB, marksValue: 5, everUnlocked: true }] }, '#arcana&major');
  expect((await mark(/^Your other eye withers/)).disabled).toBe(true);
  await userEvent.click(await mark(/^One of your eyes/));
  await userEvent.click(await mark(/^Your other eye withers/));
  expect(now()).toMatchObject({ debilityMiserable: true, debilityMiserableLocked: true });
  await userEvent.click(await mark(/^One of your eyes/));
  expect(now()).toMatchObject({ debilityMiserable: false, debilityMiserableLocked: false });
  expect(now().arcanaMajor![0]!.consequencesMarked).toMatchObject({ 'orb-eye-1': false, 'orb-eye-1a': false });
});

it('shows each major arcanum of the book', async () => {
  const { MAJOR_ARCANA } = await import('@/rules/arcana/major');
  const arcanaMajor = MAJOR_ARCANA.map(({ id }) => ({ ...ORB, id, marksValue: 99, everUnlocked: true }));
  show('arcana', 'seeker', { arcanaMajor }, '#arcana&major');
  for (const { name } of MAJOR_ARCANA) expect((await screen.findAllByText(name)).length).toBeGreaterThan(0);
  expect((await screen.findAllByRole('textbox', { name: /^HP/ })).length).toBeGreaterThan(0);
});

it('makes an own arcanum with the three kinds of parts', async () => {
  show('arcana', 'fox', {});
  await press('Create custom arcanum');
  const create = await screen.findByRole<HTMLButtonElement>('button', { name: /^Create/ });
  expect(create.disabled).toBe(true);
  await type('Name *', 'Moon Lens');
  await press('Checkbox list');
  expect(create.disabled).toBe(true); // a part without a label
  await type('Checkbox list label', 'Rites');
  await type('Checkboxes', 'Face east{Enter}Speak');
  await press('Checkbox track');
  await type('Checkbox track label', 'Charge');
  await press('Text box');
  await type('Text box label', 'Notes');
  await userEvent.click(create);
  await userEvent.click(await mark('Face east'));
  await press('Increase Charge');
  await type('Notes', 'X');
  expect(now().customArcana![0]).toMatchObject({
    tab: 'minor',
    name: 'Moon Lens',
    parts: [{ items: [{ checked: true }, { checked: false }] }, { max: 3, value: 1 }, { value: 'X' }],
  });
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull());
});
