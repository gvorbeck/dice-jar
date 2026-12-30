// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { noFocusZoom } from './noFocusZoom';

const PLAIN = 'width=device-width, initial-scale=1.0';
const viewport = () => document.querySelector<HTMLMetaElement>('meta[name="viewport"]')!.content;
const start = (isIos: boolean) => {
  vi.stubGlobal('CSS', { supports: () => isIos });
  noFocusZoom();
};
beforeEach(() => void (document.head.innerHTML = `<meta name="viewport" content="${PLAIN}">`));
afterEach(() => vi.unstubAllGlobals());

it('keeps the page still on an iPhone when a small text box gets the focus', () => {
  start(true);
  expect(viewport()).toBe(`${PLAIN}, maximum-scale=1`);
});

it('changes nothing elsewhere, where it would stop the zoom of the player', () => {
  start(false);
  expect(viewport()).toBe(PLAIN);
});
