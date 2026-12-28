// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { FirebaseApp } from 'firebase/app';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GameLockSection, LockedGame, SupporterSection, isLocked, usePremium } from './browser';

const m = vi.hoisted(() => ({
  calls: [] as { region: string; name: string; data: unknown }[],
  answer: vi.fn(),
  auth: { currentUser: null as null | { uid: string }, authStateReady: async () => {} },
  signIn: vi.fn(),
  reload: vi.fn(),
}));
vi.mock('firebase/auth', () => ({
  getAuth: () => m.auth,
  signInAnonymously: async (auth: typeof m.auth) => {
    m.signIn();
    auth.currentUser = { uid: 'u1' };
  },
}));
vi.mock('firebase/functions', () => ({
  getFunctions: (_app: unknown, region: string) => ({ region }),
  httpsCallable: (fns: { region: string }, name: string) => async (data: unknown) => {
    m.calls.push({ region: fns.region, name, data });
    return { data: await m.answer(name) };
  },
}));

const app = {} as FirebaseApp;
const NOW = 1_800_000_000_000;
const HOUR = 60 * 60 * 1000;
// A game page in small: it asks usePremium once and passes the answer on.
function GamePage({ until }: { until: number | null }) {
  return <SupporterSection app={app} gameId="g1" premium={usePremium(app, 'g1', until)} features={['Game backups', 'Printable sheets']} />;
}
const section = (until: number | null) => <GamePage until={until} />;
const submit = (code: string) => {
  fireEvent.change(screen.getByLabelText('Supporter code'), { target: { value: code } });
  fireEvent.submit(screen.getByLabelText('Supporter code').closest('form')!);
};
const settle = () => act(() => vi.advanceTimersByTimeAsync(0));

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  m.calls.length = 0;
  m.answer.mockReset().mockResolvedValue({ until: null });
  m.auth.currentUser = null;
  m.signIn.mockReset();
  m.reload.mockReset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('turns premium on with a code, and clears the code', async () => {
  render(section(null));
  expect(screen.getByText('Premium is off. A supporter code turns on these features for everyone in this game:')).toBeTruthy();
  expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Game backups', 'Printable sheets']);
  submit(' DICE-1 ');
  await settle();
  expect(m.calls).toEqual([{ region: 'us-east1', name: 'supporterActivate', data: { gameId: 'g1', key: ' DICE-1 ' } }]);
  expect((screen.getByLabelText('Supporter code') as HTMLInputElement).value).toBe('');
});

it('revokes with the code while premium is on', async () => {
  render(section(NOW + HOUR));
  expect(screen.getByText(/^Premium is on for everyone in this game\./)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Revoke', hidden: true })).toBeTruthy();
  submit('DICE-1');
  await settle();
  expect(m.calls).toEqual([{ region: 'us-east1', name: 'supporterRevoke', data: { gameId: 'g1', key: 'DICE-1' } }]);
});

it("shows the Function's own message for a refusal, and a general one for anything else", async () => {
  m.answer.mockRejectedValueOnce(Object.assign(new Error('That code is in use on another game.'), { code: 'functions/already-exists' }));
  render(section(null));
  submit('DICE-1');
  await settle();
  expect(screen.getByText('That code is in use on another game.')).toBeTruthy();
  m.answer.mockRejectedValueOnce(Object.assign(new Error('internal'), { code: 'functions/internal' }));
  submit('DICE-1');
  await settle();
  expect(screen.getByText('Something went wrong. Check your connection and try again.')).toBeTruthy();
});

it('asks the server once to renew a premium date that has passed', async () => {
  render(section(NOW - HOUR));
  await settle();
  expect(screen.getByText(/Premium is off/)).toBeTruthy();
  expect(m.calls).toEqual([{ region: 'us-east1', name: 'supporterRefresh', data: { gameId: 'g1' } }]);
});

it('turns off when the date passes while the page is open, then asks to renew', async () => {
  render(section(NOW + HOUR));
  await act(() => vi.advanceTimersByTimeAsync(HOUR - 1));
  expect(screen.getByText(/^Premium is on for everyone in this game\./)).toBeTruthy();
  expect(m.calls).toEqual([]);
  await act(() => vi.advanceTimersByTimeAsync(1));
  expect(screen.getByText(/Premium is off/)).toBeTruthy();
  expect(m.calls.map((c) => c.name)).toEqual(['supporterRefresh']);
});

it('turns off at once when a date that has already passed arrives later', async () => {
  const { rerender } = render(section(null));
  await act(() => vi.advanceTimersByTimeAsync(2 * HOUR));
  rerender(section(NOW + HOUR));
  await settle();
  expect(screen.getByText(/Premium is off/)).toBeTruthy();
  expect(m.calls.map((c) => c.name)).toEqual(['supporterRefresh']);
});

it('shows the general message for an error with no code', async () => {
  m.answer.mockRejectedValueOnce(new Error('offline'));
  render(section(null));
  submit('DICE-1');
  await settle();
  expect(screen.getByText('Something went wrong. Check your connection and try again.')).toBeTruthy();
});

it('leaves a game without premium alone, and a failed renewal quiet', async () => {
  render(section(null));
  await settle();
  expect(m.calls).toEqual([]);
  cleanup();
  m.answer.mockRejectedValueOnce(new Error('offline'));
  render(section(NOW - HOUR));
  await settle();
  expect(screen.queryByText(/went wrong/)).toBeNull();
});

const CHECKOUT = 'https://buy.polar.sh/polar_cl_gUq4HCkKz8z5PBQPv5ePx3St1KHAHBoc9UOPL2yqaUS';
const PORTAL = 'https://polar.sh/dice-jar/portal';
const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href');

it('offers a code and the subscription page while premium is off, in a new tab', () => {
  render(section(null));
  expect(href('Get a supporter code')).toBe(CHECKOUT);
  expect(href('Manage subscription')).toBe(PORTAL);
  for (const a of screen.getAllByRole('link'))
    expect([a.getAttribute('target'), a.getAttribute('rel')]).toEqual(['_blank', 'noopener noreferrer']);
});

it('offers only the subscription page while premium is on', () => {
  render(section(NOW + HOUR));
  fireEvent.click(screen.getByRole('button', { name: 'Premium: Active' }));
  expect(screen.queryByRole('link', { name: 'Get a supporter code' })).toBeNull();
  expect(href('Manage subscription')).toBe(PORTAL);
});

const toggle = (name: string) => screen.getByRole('button', { name });

it('is open under "Premium" while premium is off', () => {
  render(section(null));
  expect(screen.getByRole('region', { name: 'Premium' })).toBeTruthy();
  expect(toggle('Premium').getAttribute('aria-expanded')).toBe('true');
  expect(screen.getByRole('button', { name: 'Turn on' })).toBeTruthy();
});

it('closes under "Premium: Active" once premium turns on, and opens on a click', () => {
  const { rerender } = render(section(null));
  rerender(section(NOW + HOUR));
  expect(screen.getByRole('region', { name: 'Premium: Active' })).toBeTruthy();
  expect(toggle('Premium: Active').getAttribute('aria-expanded')).toBe('false');
  expect(screen.queryByRole('button', { name: 'Revoke' })).toBeNull();
  fireEvent.click(toggle('Premium: Active'));
  expect(screen.getByRole('button', { name: 'Revoke' })).toBeTruthy();
});

it('moves focus to the title once a code turns premium on, so a keyboard user keeps their place', async () => {
  const { rerender } = render(section(null));
  submit('DICE-1');
  await settle();
  rerender(section(NOW + HOUR));
  expect(document.activeElement).toBe(toggle('Premium: Active'));
});

it('leaves focus alone when premium turns on from another tab', () => {
  const { rerender } = render(section(null));
  rerender(section(NOW + HOUR));
  expect(document.activeElement).toBe(document.body);
});

it('leaves focus alone when a refused code is followed by a change from another tab', async () => {
  m.answer.mockRejectedValueOnce(new Error('offline'));
  const { rerender } = render(section(null));
  submit('DICE-1');
  await settle();
  rerender(section(NOW + HOUR));
  expect(document.activeElement).toBe(document.body);
});

it('asks once an hour at most, so a device clock a day ahead cannot call without end', async () => {
  // The server's one-day date has already passed for this device.
  m.answer.mockResolvedValue({ until: null });
  const { rerender } = render(section(NOW - 3));
  await settle();
  rerender(section(NOW - 2)); // the renewed date arrives through the game document
  await settle();
  rerender(section(NOW - 1));
  await settle();
  expect(m.calls.length).toBe(1);
  await act(() => vi.advanceTimersByTimeAsync(HOUR));
  expect(m.calls.length).toBe(2);
});

it('does not make another game wait for this one', async () => {
  function Switch({ gameId }: { gameId: string }) {
    usePremium(app, gameId, NOW - HOUR);
    return null;
  }
  const { rerender } = render(<Switch gameId="g1" />);
  await settle();
  rerender(<Switch gameId="g2" />);
  await settle();
  expect(m.calls.map((c) => c.data)).toEqual([{ gameId: 'g1' }, { gameId: 'g2' }]);
});

// The game password.
Object.defineProperty(window, 'location', { value: { reload: m.reload } });
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

it('sets a password after an anonymous sign-in, and clears the field', async () => {
  render(<GameLockSection app={app} gameId="g1" locked={false} />);
  // The app boxes and titles it, as it does the backup.
  expect(screen.queryByRole('heading')).toBeNull();
  expect(screen.queryByRole('region')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Remove password' })).toBeNull();
  type('New password', 'open sesame');
  press('Set password');
  await settle();
  expect(m.signIn).toHaveBeenCalledOnce();
  expect(m.calls).toEqual([{ region: 'us-east1', name: 'gameLock', data: { gameId: 'g1', password: 'open sesame' } }]);
  expect((screen.getByLabelText('New password') as HTMLInputElement).value).toBe('');
});

it('changes or removes the password of a locked game, signed in already', async () => {
  m.auth.currentUser = { uid: 'u1' };
  render(<GameLockSection app={app} gameId="g1" locked />);
  type('New password', 'open sesame 2');
  press('Change password');
  await settle();
  press('Remove password');
  await settle();
  expect(m.signIn).not.toHaveBeenCalled();
  expect(m.calls.map((c) => c.data)).toEqual([
    { gameId: 'g1', password: 'open sesame 2' },
    { gameId: 'g1', password: '' },
  ]);
});

it("shows the password Function's own message for a refusal", async () => {
  m.answer.mockRejectedValueOnce(Object.assign(new Error('A password needs 8 to 200 characters.'), { code: 'functions/invalid-argument' }));
  render(<GameLockSection app={app} gameId="g1" locked={false} />);
  type('New password', 'short');
  press('Set password');
  await settle();
  expect(screen.getByText('A password needs 8 to 200 characters.')).toBeTruthy();
});

it('knows a locked game by the refusal of its read', () => {
  expect([
    isLocked(Object.assign(new Error('x'), { code: 'permission-denied' })),
    isLocked(new Error('offline')),
    isLocked(undefined),
  ]).toEqual([true, false, false]);
});

it('asks once whether premium has ended, and reloads when the server opened the game', async () => {
  render(<LockedGame app={app} gameId="g1" />);
  await settle();
  expect(m.calls).toEqual([{ region: 'us-east1', name: 'supporterRefresh', data: { gameId: 'g1' } }]);
  expect(m.reload).toHaveBeenCalledOnce();
});

it('stays locked while premium is on, or when the question fails', async () => {
  m.answer.mockResolvedValueOnce({ until: NOW + HOUR });
  render(<LockedGame app={app} gameId="g1" />);
  await settle();
  cleanup();
  m.answer.mockRejectedValueOnce(new Error('offline'));
  render(<LockedGame app={app} gameId="g1" />);
  await settle();
  expect(m.reload).not.toHaveBeenCalled();
  expect(screen.queryByText(/went wrong/)).toBeNull();
});

it('unlocks with the password, then reloads', async () => {
  m.answer.mockResolvedValueOnce({ until: NOW + HOUR });
  render(<LockedGame app={app} gameId="g1" />);
  await settle();
  m.answer.mockRejectedValueOnce(Object.assign(new Error('That password is wrong.'), { code: 'functions/permission-denied' }));
  type('Password', 'guess');
  press('Unlock');
  await settle();
  expect(screen.getByText('That password is wrong.')).toBeTruthy();
  expect(m.reload).not.toHaveBeenCalled();
  type('Password', 'open sesame');
  press('Unlock');
  await settle();
  expect(m.signIn).toHaveBeenCalledOnce();
  expect(m.calls.slice(1).map((c) => [c.name, c.data])).toEqual([
    ['gameUnlock', { gameId: 'g1', password: 'guess' }],
    ['gameUnlock', { gameId: 'g1', password: 'open sesame' }],
  ]);
  expect(m.reload).toHaveBeenCalledOnce();
});

it('sets a new password with the supporter code, then reloads', async () => {
  m.answer.mockResolvedValueOnce({ until: NOW + HOUR });
  render(<LockedGame app={app} gameId="g1" />);
  await settle();
  expect(screen.getByRole('button', { name: 'Forgot the password?' }).getAttribute('aria-expanded')).toBe('false');
  press('Forgot the password?');
  type('Supporter code', 'DICE-1');
  type('New password', 'open sesame');
  press('Reset password');
  await settle();
  expect(m.calls.slice(1)).toEqual([
    { region: 'us-east1', name: 'gameLockReset', data: { gameId: 'g1', key: 'DICE-1', password: 'open sesame' } },
  ]);
  expect(m.reload).toHaveBeenCalledOnce();
});

it('asks for the owner code, and no premium, in an app with no premium', async () => {
  render(<LockedGame app={app} gameId="g1" ownerReset />);
  await settle();
  expect(m.calls).toEqual([]);
  press('Forgot the password?');
  type('Owner code', 'the-owner-code');
  type('New password', 'fresh start');
  press('Reset password');
  await settle();
  expect(m.calls.map((c) => c.name)).toEqual(['gameLockReset']);
});
