import { clamp } from '@dice-jar/clamp';
import { useEffect, useRef, type ReactNode } from 'react';
import { dots, useScreen } from './screen';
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
  jolt,
  android,
  tag = 'VITALS',
  mid,
  size,
  children,
}: {
  stress: number;
  flat?: boolean;
  jolt?: string | undefined;
  android: boolean;
  tag?: ReactNode;
  mid?: string;
  size: Size;
  children?: ReactNode;
}) => {
  const live = useRef({
    joltUntil: 0,
    t: 0,
    phase: 0,
    carry: 0,
    buf: [] as number[],
    head: 0,
    beat: { at: 0, gap: 0.9, amp: 1, odd: false } as Beat,
  });
  const v = vitals(stress, flat, android);

  const step = (n: number) => {
    const s = live.current;
    for (let k = 0; k < n; k++) {
      let peak = 0;
      for (let q = 0; q < SAMPLES; q++) {
        const dt = 1 / (COLUMNS_PER_SECOND * SAMPLES);
        s.t += dt;
        if (flat) continue;
        const jolted = s.t < s.joltUntil;
        const { e, rate, noisy } = vitals(stress, false);
        s.phase = (s.phase + 2 * Math.PI * carrierSpeed(jolted ? 1 : e) * dt) % (2 * Math.PI);
        if (!android && s.t >= s.beat.at + s.beat.gap) s.beat = nextBeat(s.t, jolted ? JOLT.bpm : rate!, jolted ? 1 : e, Math.random);
        const y = android
          ? carrier(s.t, s.phase, jolted ? 1 : e, jolted || noisy, Math.random)
          : signal(s.t, s.beat, jolted ? 1 : e, jolted || noisy, Math.random);
        if (Math.abs(y) > Math.abs(peak)) peak = y;
      }
      s.buf[s.head] = peak;
      s.head = (s.head + 1) % (s.buf.length || 1);
    }
  };
  const { canvas, redraw } = useScreen((ctx, dt) => {
    const s = live.current;
    const { width: W, height: H } = ctx.canvas;
    if (s.buf.length !== W) {
      s.buf = new Array(W).fill(0);
      s.head = 0;
      step(W - 8);
    } else if (dt === null)
      step(W - 8); // a still trace is drawn whole again
    else {
      s.carry += dt * COLUMNS_PER_SECOND;
      const n = Math.floor(s.carry);
      s.carry -= n;
      step(n);
    }
    const css = getComputedStyle(ctx.canvas);
    const hot = vitals(stress, flat).alert || s.t < s.joltUntil;
    ctx.clearRect(0, 0, W, H);
    dots(ctx, css.getPropertyValue('--rule'));
    ctx.fillStyle = css.getPropertyValue(hot ? '--alert' : '--live');
    const base = Math.round(H * (android ? 0.5 : 0.64)); // the heartbeat rests low and spikes up; the wave swings evenly about the middle
    const amp = H * 0.52;
    const at = (col: number) => clamp(Math.round(base - s.buf[col]! * amp), 0, H - 1);
    let last: number | null = null;
    for (let col = 0; col < W; col++) {
      const age = (s.head - 1 - col + W) % W;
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
    const hx = (s.head - 1 + W) % W;
    ctx.fillRect(hx - 1, clamp(at(hx) - 1, 0, H - 3), 3, 3);
  });

  useEffect(redraw, [stress, flat, android, redraw]); // a still trace follows Stress
  useEffect(() => {
    if (jolt) live.current.joltUntil = live.current.t + JOLT.seconds;
  }, [jolt]);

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
