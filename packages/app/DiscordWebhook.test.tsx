// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { FirebaseApp } from 'firebase/app';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DiscordWebhook, useDiscordWebhook } from './DiscordWebhook';

const m = vi.hoisted(() => ({ calls: [] as { region: string; data: unknown }[], answer: vi.fn() }));
vi.mock('firebase/functions', () => ({
  getFunctions: (_app: unknown, region: string) => ({ region }),
  httpsCallable: (fns: { region: string }) => async (data: unknown) => {
    m.calls.push({ region: fns.region, data });
    return { data: await m.answer(data) };
  },
}));

const app = {} as FirebaseApp;
function Panel() {
  const webhook = useDiscordWebhook(app, 'us-east1', 'g1');
  return (
    <>
      <p>{webhook.status?.connected ? 'on' : 'off'}</p>
      <DiscordWebhook webhook={webhook} />
    </>
  );
}
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r))));
const type = (url: string) => fireEvent.change(screen.getByLabelText(/Webhook URL/), { target: { value: url } });
const connect = () => screen.getByRole('button', { name: 'Connect' });

beforeEach(() => {
  m.calls.length = 0;
  m.answer.mockReset().mockResolvedValue({ connected: false, name: '' });
});
afterEach(cleanup);

it('asks for the status, connects a trimmed URL and disconnects', async () => {
  render(<Panel />);
  expect(screen.getByText('Checking…')).toBeTruthy();
  await settle();
  expect(m.calls).toEqual([{ region: 'us-east1', data: { gameId: 'g1' } }]);
  expect(connect()).toHaveProperty('disabled', true);
  m.answer.mockResolvedValue({ connected: true, name: 'Table channel' });
  type('  https://discord.com/api/webhooks/1/abc  ');
  fireEvent.submit(connect().closest('form')!);
  await settle();
  expect(m.calls.at(-1)?.data).toEqual({ gameId: 'g1', url: 'https://discord.com/api/webhooks/1/abc' });
  expect(screen.getByText('Table channel')).toBeTruthy();
  expect(screen.getByText('on')).toBeTruthy();
  expect(screen.getByText('Connected. Check the channel for a test message.')).toBeTruthy();
  m.answer.mockResolvedValue({ connected: false, name: '' });
  fireEvent.click(screen.getByRole('button', { name: 'Disconnect' }));
  await settle();
  expect(m.calls.at(-1)?.data).toEqual({ gameId: 'g1', url: '' });
  expect(screen.getByText('Disconnected. Rolls no longer post to Discord.')).toBeTruthy();
});

it('ignores an empty URL, and shows the Function’s own words or a general line', async () => {
  render(<Panel />);
  await settle();
  fireEvent.submit(connect().closest('form')!);
  expect(m.calls).toHaveLength(1);
  m.answer.mockRejectedValue(Object.assign(new Error('That isn’t a webhook.'), { code: 'functions/invalid-argument' }));
  type('nope');
  fireEvent.submit(connect().closest('form')!);
  await settle();
  expect(screen.getByText('That isn’t a webhook.')).toBeTruthy();
  m.answer.mockRejectedValue(new Error('internal'));
  fireEvent.submit(connect().closest('form')!);
  await settle();
  expect(screen.getByText('Something went wrong. Check your connection and try again.')).toBeTruthy();
});

it('says when the status cannot be checked', async () => {
  m.answer.mockRejectedValue(new Error('offline'));
  render(<Panel />);
  await settle();
  expect(screen.getByText(/Couldn't check the Discord connection/)).toBeTruthy();
});
