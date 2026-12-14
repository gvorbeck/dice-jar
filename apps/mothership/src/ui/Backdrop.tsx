import { useEffect, useRef } from 'react';

export type BackdropKind = 'space' | 'grid' | 'off';

const FRAME_MS = 40; // about 25 frames a second

interface Star {
  x: number;
  y: number;
  z: 0 | 1 | 2;
  p: number;
}
interface Rock {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  pts: { a: number; r: number }[];
}

/** One-pixel line from (a, b) to (c, d). */
const line = (x: CanvasRenderingContext2D, a: number, b: number, c: number, d: number) => {
  const n = Math.max(Math.abs(c - a), Math.abs(d - b)) | 0;
  for (let i = 0; i <= n; i++) x.fillRect(Math.round(a + ((c - a) * i) / (n || 1)), Math.round(b + ((d - b) * i) / (n || 1)), 1, 1);
};
const wrap = (n: number, m: number) => ((n % m) + m) % m;

/** Stars, and drifting asteroids (`space`) or a grid floor (`grid`), behind the page. Decoration only: hidden from screen readers and clicks. */
export const Backdrop = ({ kind, paused }: { kind: BackdropKind; paused: boolean }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ kind, paused, draw: () => {} });

  useEffect(() => {
    live.current.kind = kind;
    live.current.paused = paused;
    live.current.draw();
  }, [kind, paused]);

  useEffect(() => {
    const c = canvas.current;
    const x = c?.getContext('2d');
    if (!c || !x) return;
    const s = live.current;
    let t = 0;
    let W = 0;
    let H = 0;
    let stars: Star[] = [];
    let rocks: Rock[] = [];

    const seed = () => {
      const R = Math.random;
      const count = Math.max(3, Math.round(H / 90));
      stars = Array.from({ length: Math.round((W * H) / 420) }, () => ({
        x: (R() * W) | 0,
        y: R() * H,
        z: ((R() * R() * 3) | 0) as Star['z'],
        p: R() * 6,
      }));
      rocks = Array.from({ length: count }, (_, i) => ({
        x: i % 2 ? R() * W * 0.18 : W - R() * W * 0.18,
        y: ((i + R()) * H) / count,
        vx: (R() - 0.5) * 3,
        vy: 1 + R() * 3,
        spin: (R() - 0.5) * 0.4,
        pts: Array.from({ length: 9 }, (_, k) => ({ a: (k / 9) * Math.PI * 2, r: (5 + (i % 3) * 5) * (0.65 + R() * 0.55) })),
      }));
    };
    const draw = () => {
      const w = Math.max(40, Math.floor(c.clientWidth / 3));
      const h = Math.max(40, Math.floor(c.clientHeight / 3));
      if (w !== W || h !== H) {
        W = c.width = w;
        H = c.height = h;
        seed();
      }
      x.clearRect(0, 0, W, H);
      if (s.kind === 'off') return;
      const css = getComputedStyle(c);
      const ink = css.getPropertyValue('--ink');
      const muted = css.getPropertyValue('--ink-muted');
      for (const star of stars) {
        x.fillStyle = star.z === 2 ? ink : muted;
        x.globalAlpha = (0.3 + star.z * 0.22) * (0.65 + 0.35 * Math.sin(t * 2 + star.p));
        const d = star.z === 2 ? 2 : 1;
        x.fillRect(star.x, wrap(star.y + t * [2, 5, 11][star.z]!, H) | 0, d, d);
      }
      if (s.kind === 'grid') {
        const horizon = H - Math.min(110, H * 0.4);
        x.fillStyle = css.getPropertyValue('--live');
        x.globalAlpha = 0.28;
        line(x, 0, horizon, W, horizon);
        for (let k = -12; k <= 12; k++) line(x, W / 2 + k * 9, horizon, W / 2 + k * 70, H);
        for (let k = 0; k < 9; k++) {
          const f = wrap(k / 9 + t * 0.08, 1);
          const y = horizon + f * f * (H - horizon);
          line(x, 0, y, W, y);
        }
      } else {
        x.fillStyle = muted;
        x.globalAlpha = 0.5;
        for (const k of rocks) {
          const cx = wrap(k.x + k.vx * t + 20, W + 40) - 20;
          const cy = wrap(k.y + k.vy * t + 20, H + 40) - 20;
          const a = k.spin * t;
          const at = (p: Rock['pts'][number]) => [cx + Math.cos(p.a + a) * p.r, cy + Math.sin(p.a + a) * p.r] as const;
          k.pts.forEach((p, i) => line(x, ...at(p), ...at(k.pts[(i + 1) % k.pts.length]!)));
        }
      }
      x.globalAlpha = 1;
    };

    s.draw = draw;
    draw();
    const resized = new ResizeObserver(draw);
    resized.observe(c);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches)
      return () => {
        resized.disconnect();
        s.draw = () => {};
      };
    let raf = 0;
    let prev = performance.now();
    let last = 0;
    const loop = (now: number) => {
      if (now - last > FRAME_MS) {
        if (!s.paused) t += Math.min(0.1, (now - prev) / 1000); // a pause freezes the clock
        prev = last = now;
        draw();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      resized.disconnect();
      s.draw = () => {};
    };
  }, []);

  return <canvas ref={canvas} className="backdrop" aria-hidden="true" />;
};
