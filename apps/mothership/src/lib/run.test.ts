// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { run, useJolts } from './run';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const base = { label: 'L', line: 'LINE', total: 3 };
const doors = () => ({ up: vi.fn(), act: vi.fn() });

it('shows an error, saves a quiet change, and logs the rest and anything typed', () => {
  const d = doors();
  run(d, { ...base, error: true });
  expect(d.act).toHaveBeenLastCalledWith({ label: 'L', detail: 'LINE' });
  run(d, { ...base, quiet: true });
  expect(d.up).toHaveBeenCalledTimes(1);
  expect(d.act).toHaveBeenCalledTimes(1);
  run(d, { ...base, quiet: true }, true);
  expect(d.act).toHaveBeenLastCalledWith(expect.objectContaining({ detail: 'LINE', total: 3 }));
});

it('tells the heart monitor of each failed Panic Check, from the button or typed', () => {
  let seen = -1;
  const Probe = () => {
    seen = useJolts();
    return null;
  };
  act(() => createRoot(document.createElement('div')).render(createElement(Probe)));
  const before = seen;
  act(() => run(doors(), { ...base, jolt: true }));
  act(() => run(doors(), { ...base, jolt: true }, true));
  expect(seen).toBe(before + 2);
});
