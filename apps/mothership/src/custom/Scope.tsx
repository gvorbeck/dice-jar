import { useEffect, useRef } from 'react';
import { scope } from '@/lib/scope';
import type { Ship } from '@/model/ship';
import { dots, useScreen } from '@/lib/screen';

const TURN = 4; // seconds for one turn of the sweep
const PING = 3; // seconds from one transponder ping to the next
const TRAIL = 0.9; // radians of fading glow behind the sweep

/**
 * The sensor scope: a round screen with a sweep, in the heart monitor's frame. It shows the ship's own state only, never contacts,
 * so it needs no data the manifest does not keep.
 */
export const Scope = ({ s }: { s: Ship }) => {
  const v = scope(s);
  // t starts half a ping in, so a still frame shows the ping ring.
  const live = useRef({ angle: -Math.PI / 2, t: PING / 2, hold: 0 });
  const { canvas, redraw } = useScreen((ctx, dt) => {
    const st = live.current;
    const { width: W, height: H } = ctx.canvas;
    if (dt !== null) {
      st.t += dt;
      if (v.sweep === 'stuttering' && st.hold <= 0 && Math.random() < dt * 1.5) st.hold = 0.2 + Math.random() * 0.5; // the sweep catches
      if (st.hold > 0) {
        st.hold -= dt;
        if (st.hold <= 0) st.angle += Math.random() * 0.8; // and jumps on
      } else if (v.sweep !== 'stopped') st.angle += (2 * Math.PI * dt) / TURN;
      st.angle %= 2 * Math.PI;
    }
    const css = getComputedStyle(ctx.canvas);
    const cx = (W - 1) / 2;
    const cy = (H - 1) / 2;
    const r = Math.min(W, H) / 2 - 1;
    const plot = (x: number, y: number) => ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    const ring = (at: number) => {
      for (let a = 0; a < 2 * Math.PI; a += 0.5 / Math.max(1, at)) plot(cx + Math.cos(a) * at, cy + Math.sin(a) * at);
    };
    const spoke = (a: number) => {
      for (let d = 0; d <= r; d++) plot(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
    };
    const lit = v.dim ? 0.35 : 1; // emergency power only

    ctx.clearRect(0, 0, W, H);
    dots(ctx, css.getPropertyValue('--rule'));
    ctx.fillStyle = css.getPropertyValue(v.dim ? '--alert' : '--live');
    ctx.globalAlpha = 0.45 * lit;
    for (const at of [r, (r * 2) / 3, r / 3]) ring(at);
    if (v.ping) {
      const p = (st.t % PING) / PING;
      ctx.globalAlpha = 1 - p;
      ring(p * r);
    }
    for (let k = 0; k < 12; k++) {
      ctx.globalAlpha = lit * (1 - k / 12);
      spoke(st.angle - (k * TRAIL) / 12);
    }
    ctx.fillStyle = css.getPropertyValue('--alert');
    for (let k = Math.round(v.noise * W * H * 0.05); k > 0; k--) {
      ctx.globalAlpha = Math.random() * 0.8;
      plot(Math.random() * W, Math.random() * H);
    }
    ctx.globalAlpha = 1;
  });
  useEffect(redraw, [v.sweep, v.ping, v.noise, v.dim, redraw]); // a still frame follows the ship

  return (
    <div className="panel monitor scope">
      <div className="panel__body monitor__body">
        <div className="monitor__readout">
          <span className="monitor__tag">SENSORS</span>
          <span className="monitor__tag">XPDR {v.ping ? 'ON' : 'OFF'}</span>
        </div>
        <div className="monitor__screen scope__screen" role="img" aria-label={v.label}>
          <canvas ref={canvas} className="monitor__canvas" />
        </div>
        <p className="scope__status" data-alert={s.megadamage > 0 || undefined} data-blink={v.abandon || undefined}>
          {v.status}
        </p>
      </div>
    </div>
  );
};
