// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, expect, it } from 'vitest';
import { usePaused } from './backdrop';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let state: ReturnType<typeof usePaused>;
const Probe = () => {
  state = usePaused();
  return null;
};
const mount = () => {
  const root = createRoot(document.createElement('div'));
  act(() => root.render(createElement(Probe)));
  return root;
};
beforeEach(() => localStorage.clear());

it('moves until paused, and remembers the pause for the next page', () => {
  const first = mount();
  expect(state[0]).toBe(false);
  act(() => state[1]());
  expect(state[0]).toBe(true);
  act(() => first.unmount());

  const second = mount();
  expect(state[0]).toBe(true);
  act(() => state[1]());
  expect(state[0]).toBe(false);
  act(() => second.unmount());
});
