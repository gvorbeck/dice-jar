// Pixel icons: one-pixel rectangles on a small grid, drawn crisp at any size. Decoration only, so screen readers skip them.
const ICONS = {
  logo: { w: 8, h: 7, d: 'M1 0h2v1H1zM5 0h2v1H5zM0 1h8v2H0zM1 3h6v1H1zM2 4h4v1H2zM3 5h2v1H3z' },
} as const;

export type IconName = keyof typeof ICONS;

/** `size` is the drawn width in CSS pixels; the height keeps the grid's shape. */
export const Icon = ({ name, size, className }: { name: IconName; size: number; className?: string }) => {
  const { w, h, d } = ICONS[name];
  return (
    <svg
      aria-hidden="true"
      className={className}
      width={size}
      height={(size * h) / w}
      viewBox={`0 0 ${w} ${h}`}
      shapeRendering="crispEdges"
      fill="currentColor"
    >
      <path d={d} />
    </svg>
  );
};
