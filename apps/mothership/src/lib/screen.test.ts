// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { dots, useScreen } from './screen';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let frames: (number | null)[] = [];
let redraw = () => {};
const Probe = () => {
  const screen = useScreen((_, dt) => void frames.push(dt));
  redraw = screen.redraw;
  return createElement('canvas', { ref: screen.canvas });
};

let rafs: FrameRequestCallback[] = [];
let resize = () => {};
const reduced = (on: boolean) => vi.stubGlobal('matchMedia', () => ({ matches: on }));
const mount = () => {
  const box = document.createElement('div');
  const root = createRoot(box);
  act(() => root.render(createElement(Probe)));
  return { root, box };
};

beforeEach(() => {
  frames = [];
  rafs = [];
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    return { canvas: this } as unknown as CanvasRenderingContext2D;
  } as never);
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => rafs.push(f));
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(f: () => void) {
        resize = f;
      }
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('paints a still frame, then one frame per animation frame with the seconds between them, at most 0.1', () => {
  reduced(false);
  const { root } = mount();
  expect(frames).toEqual([null]);
  const start = performance.now();
  rafs.shift()!(start + 50);
  rafs.shift()!(start + 5000);
  expect(frames[1]).toBeGreaterThan(0.04);
  expect(frames[2]).toBe(0.1);
  redraw(); // the loop draws the next frame anyway
  expect(frames).toHaveLength(3);
  act(() => root.unmount());
  expect(cancelAnimationFrame).toHaveBeenCalled();
});

it('under reduced motion paints only still frames: at the start, on a resize and on a redraw', () => {
  reduced(true);
  const { root } = mount();
  resize();
  redraw();
  expect(frames).toEqual([null, null, null]);
  expect(rafs).toHaveLength(0);
  act(() => root.unmount());
  redraw();
  expect(frames).toHaveLength(3);
});

it('keeps the canvas at a third of its CSS size, at least 16 pixels', () => {
  reduced(true);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300);
  const { root, box } = mount();
  const c = box.querySelector('canvas')!;
  expect([c.width, c.height]).toEqual([100, 16]);
  act(() => root.unmount());
});

it('dots a grid every 12 pixels', () => {
  const fillRect = vi.fn();
  dots({ canvas: { width: 13, height: 13 }, fillRect } as unknown as CanvasRenderingContext2D, 'green');
  expect(fillRect).toHaveBeenCalledWith(12, 0, 1, 1);
  expect(fillRect).toHaveBeenCalledWith(0, 12, 1, 1);
  expect(fillRect).not.toHaveBeenCalledWith(5, 5, 1, 1);
});
