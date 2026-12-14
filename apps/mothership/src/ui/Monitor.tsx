import { useEffect, useRef, type ReactNode } from 'react';
import { carrier, carrierSpeed, JOLT, nextBeat, signal, vitals, type Beat } from '@/lib/vitals';

/** Canvas heights from the design, as `data-size`: the desktop sheet, the phone sheet, a crew card and the home page. */
type Size = 'sheet' | 'phone' | 'card' | 'home';

const COLUMNS_PER_SECOND = 48;
const SAMPLES = 4; // each column keeps the tallest of four samples, so narrow spikes still show

/**
 * The heart monitor: a trace that follows Stress, drawn at a third of its CSS size and scaled up pixelated.
 * `flat` draws a straight line; the caller decides when. A change of `jolt` shakes the trace for a few seconds.
 * `android` draws a steady wave read in Hz in place of heartbeats.
 */
export const Monitor = ({
  stress,
  flat = false,
  jolt = 0,
  android,
  tag = 'VITALS',
  mid,
  size,
  children,
}: {
  stress: number;
  flat?: boolean;
  jolt?: number;
  android: boolean;
  tag?: ReactNode;
  mid?: string;
  size: Size;
  children?: ReactNode;
}) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ stress, flat, android, joltUntil: 0, t: 0, phase: 0, refill: () => {} });
  const v = vitals(stress, flat, android);

  useEffect(() => {
    live.current.stress = stress;
    live.current.flat = flat;
    live.current.android = android;
    live.current.refill();
  }, [stress, flat, android]);
  useEffect(() => {
    if (jolt) live.current.joltUntil = live.current.t + JOLT.seconds;
  }, [jolt]);

  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const s = live.current;
    let buf: number[] = [];
    let head = 0;
    let beat: Beat = { at: 0, gap: 0.9, amp: 1, odd: false };

    const fit = () => {
      const w = Math.max(40, Math.floor(c.clientWidth / 3));
      const h = Math.max(16, Math.floor(c.clientHeight / 3));
      if (c.width === w && c.height === h && buf.length === w) return false;
      c.width = w;
      c.height = h;
      buf = new Array(w).fill(0);
      head = 0;
      return true;
    };
    const step = (n: number) => {
      for (let k = 0; k < n; k++) {
        let peak = 0;
        for (let q = 0; q < SAMPLES; q++) {
          const dt = 1 / (COLUMNS_PER_SECOND * SAMPLES);
          s.t += dt;
          if (s.flat) continue;
          const jolted = s.t < s.joltUntil;
          const { e, rate, noisy } = vitals(s.stress, false);
          s.phase = (s.phase + 2 * Math.PI * carrierSpeed(jolted ? 1 : e) * dt) % (2 * Math.PI);
          if (!s.android && s.t >= beat.at + beat.gap) beat = nextBeat(s.t, jolted ? JOLT.bpm : rate!, jolted ? 1 : e, Math.random);
          const y = s.android
            ? carrier(s.t, s.phase, jolted ? 1 : e, jolted || noisy, Math.random)
            : signal(s.t, beat, jolted ? 1 : e, jolted || noisy, Math.random);
          if (Math.abs(y) > Math.abs(peak)) peak = y;
        }
        buf[head] = peak;
        head = (head + 1) % (buf.length || 1);
      }
    };
    const draw = () => {
      if (fit()) step(c.width - 8);
      const W = c.width;
      const H = c.height;
      const css = getComputedStyle(c);
      const hot = vitals(s.stress, s.flat).alert || s.t < s.joltUntil;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = css.getPropertyValue('--rule');
      ctx.globalAlpha = 0.55;
      for (let x = 0; x < W; x += 12) for (let y = 0; y < H; y += 3) ctx.fillRect(x, y, 1, 1);
      for (let y = 0; y < H; y += 12) for (let x = 0; x < W; x += 3) ctx.fillRect(x, y, 1, 1);
      ctx.fillStyle = css.getPropertyValue(hot ? '--alert' : '--live');
      const base = Math.round(H * (s.android ? 0.5 : 0.64)); // the heartbeat rests low and spikes up; the wave swings evenly about the middle
      const amp = H * 0.52;
      const at = (col: number) => Math.max(0, Math.min(H - 1, Math.round(base - buf[col]! * amp)));
      let last: number | null = null;
      for (let col = 0; col < W; col++) {
        const age = (head - 1 - col + W) % W;
        if (age > W - 9) {
          last = null; // the gap ahead of the head
          continue;
        }
        const y = at(col);
        const from = last ?? y;
        ctx.globalAlpha = Math.max(0.25, 1 - age / W);
        ctx.fillRect(col, Math.min(from, y), 1, Math.abs(from - y) + 1);
        last = y;
      }
      ctx.globalAlpha = 1;
      const hx = (head - 1 + W) % W;
      ctx.fillRect(hx - 1, Math.max(0, Math.min(H - 3, at(hx) - 1)), 3, 3);
    };

    const refill = () => {
      fit();
      step(c.width - 8);
      draw();
    };
    refill();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      s.refill = refill; // one still trace, drawn again only when its size or Stress changes
      const resized = new ResizeObserver(refill);
      resized.observe(c);
      return () => {
        resized.disconnect();
        s.refill = () => {};
      };
    }
    let raf = 0;
    let prev = performance.now();
    let carry = 0;
    const loop = (now: number) => {
      carry += Math.min(0.1, (now - prev) / 1000) * COLUMNS_PER_SECOND;
      prev = now;
      const n = Math.floor(carry);
      carry -= n;
      step(n);
      draw();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="panel monitor" data-size={size}>
      <div className="panel__body monitor__body">
        <div className="monitor__readout">
          <span className="monitor__tag">{tag}</span>
          <span className="monitor__mid">{mid}</span>
          <span className="monitor__reading">
            <span className="monitor__rate" data-alert={v.alert || undefined}>
              {v.rate ?? '--'}
            </span>{' '}
            {v.unit}
          </span>
        </div>
        <div className="monitor__screen" role="img" aria-label={v.label}>
          <canvas ref={canvas} className="monitor__canvas" />
        </div>
        {children}
      </div>
    </div>
  );
};
