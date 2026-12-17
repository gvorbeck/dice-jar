import { useCallback, useEffect, useRef } from 'react';

/** Draws one frame. `dt` is the seconds since the last frame, or null for a still frame. */
type Paint = (ctx: CanvasRenderingContext2D, dt: number | null) => void;

/**
 * A screen drawn at a third of its CSS size and scaled up pixelated: `paint` runs every animation frame.
 * Under reduced motion it runs once, then again only on a resize or a call of `redraw`.
 */
export function useScreen(paint: Paint) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ paint, redraw: () => {} });
  useEffect(() => {
    live.current.paint = paint;
  });
  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const s = live.current;
    const frame = (dt: number | null) => {
      const w = Math.max(16, Math.floor(c.clientWidth / 3));
      const h = Math.max(16, Math.floor(c.clientHeight / 3));
      if (c.width !== w) c.width = w;
      if (c.height !== h) c.height = h;
      s.paint(ctx, dt);
    };
    const still = () => frame(null);
    still();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      s.redraw = still;
      const resized = new ResizeObserver(still);
      resized.observe(c);
      return () => {
        resized.disconnect();
        s.redraw = () => {};
      };
    }
    let raf = 0;
    let prev = performance.now();
    const loop = (now: number) => {
      frame(Math.min(0.1, (now - prev) / 1000));
      prev = now;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  const redraw = useCallback(() => live.current.redraw(), []);
  return { canvas, redraw };
}

/** The screen's backdrop: a grid of dotted lines, 12 pixels apart. */
export const dots = (ctx: CanvasRenderingContext2D, color: string) => {
  const { width: W, height: H } = ctx.canvas;
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.55;
  for (let x = 0; x < W; x += 12) for (let y = 0; y < H; y += 3) ctx.fillRect(x, y, 1, 1);
  for (let y = 0; y < H; y += 12) for (let x = 0; x < W; x += 3) ctx.fillRect(x, y, 1, 1);
  ctx.globalAlpha = 1;
};
