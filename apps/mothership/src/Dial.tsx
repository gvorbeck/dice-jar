// The Stress gauge from the design: 21 ticks from 0 to 20 on a half circle, a red arc from 15, and a needle that shakes harder as Stress rises.
// Decoration: the number and its buttons beside it carry the value for screen readers.

const HOT = 15;
const C = 100; // the pivot, at the bottom middle of a 200 by 112 box

/** The point at radius r for Stress v: 0 at the left end, 20 at the right. */
const at = (v: number, r: number) => {
  const a = (((v - 10) * 9) / 180) * Math.PI;
  return `${(C + r * Math.sin(a)).toFixed(2)} ${(C - r * Math.cos(a)).toFixed(2)}`;
};
const arc = (from: number, to: number, r: number) => `M${at(from, r)}A${r} ${r} 0 0 1 ${at(to, r)}`;

export const Dial = ({ stress }: { stress: number }) => {
  const hot = stress >= HOT || undefined;
  return (
    <svg className="dial" viewBox="0 0 200 112" aria-hidden="true" data-hot={hot}>
      <path className="dial__rim" d={arc(0, 20, 85)} />
      <path className="dial__inner" d={arc(0, 20, 55)} />
      <path className="dial__danger" d={arc(HOT, 20, 85)} />
      {stress > 0 && <path className="dial__fill" d={arc(0, stress, 78)} />}
      {Array.from({ length: 21 }, (_, v) => (
        <path
          key={v}
          className="dial__tick"
          d={`M${at(v, v % 5 ? 64 : 60)}L${at(v, 72)}`}
          data-long={v % 5 === 0 || undefined}
          data-on={v <= stress || undefined}
        />
      ))}
      <text className="dial__label" x="12" y="110">
        0
      </text>
      <text className="dial__label" x="178" y="110">
        20
      </text>
      <g transform={`rotate(${(stress - 10) * 9} ${C} ${C})`}>
        <g className="dial__needle" data-shake={Math.min(5, Math.floor(stress / 4) + 1)}>
          <path d={`M${C - 3} ${C}L${C} ${C - 70}L${C + 3} ${C}Z`} />
        </g>
      </g>
      <rect className="dial__hub" x={C - 6} y={C - 6} width="12" height="12" />
    </svg>
  );
};
