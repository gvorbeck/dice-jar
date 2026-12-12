// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { PHONE, WIDE, usePhone, useWide } from './usePhone';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let seen: boolean[] = [];
const Probe = () => {
  seen.push(usePhone());
  return null;
};
const WideProbe = () => {
  seen.push(useWide());
  return null;
};

it('follows the phone media query as it changes', () => {
  let matches = true;
  let fire = () => {};
  vi.stubGlobal('matchMedia', (q: string) => ({
    get matches() {
      return q === PHONE && matches;
    },
    addEventListener: (_: string, f: () => void) => (fire = f),
    removeEventListener: () => {},
  }));
  seen = [];
  const root = createRoot(document.createElement('div'));
  act(() => root.render(createElement(Probe)));
  expect(seen.at(-1)).toBe(true);
  matches = false;
  act(() => fire());
  expect(seen.at(-1)).toBe(false);
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it('reads the wide media query on its own', () => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === WIDE, addEventListener: () => {}, removeEventListener: () => {} }));
  seen = [];
  const root = createRoot(document.createElement('div'));
  act(() => root.render(createElement(WideProbe)));
  expect(seen.at(-1)).toBe(true);
  act(() => root.unmount());
  vi.unstubAllGlobals();
});
