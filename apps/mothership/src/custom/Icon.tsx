// Pixel icons: one-pixel rectangles on a small grid, drawn crisp at any size. Decoration only, so screen readers skip them.
const ICONS = {
  trauma: {
    w: 13,
    h: 10,
    d: 'M6 0h1v1h-1zM5 1h3v1h-3zM5 2h1v1h-1zM7 2h1v1h-1zM4 3h2v1h-2zM7 3h2v1h-2zM4 4h1v1h-1zM6 4h1v1h-1zM8 4h1v1h-1zM3 5h2v1h-2zM6 5h1v1h-1zM8 5h2v1h-2zM3 6h2v1h-2zM6 6h1v1h-1zM8 6h2v1h-2zM2 7h3v1h-3zM8 7h3v1h-3zM2 8h4v1h-4zM7 8h4v1h-4zM1 9h11v1h-11z',
  },
  armor: {
    w: 12,
    h: 10,
    d: 'M0 0h4v1h-4zM8 0h4v1h-4zM0 1h5v1h-5zM7 1h5v1h-5zM1 2h10v1h-10zM2 3h8v1h-8zM2 4h3v1h-3zM7 4h3v1h-3zM2 5h8v1h-8zM2 6h3v1h-3zM7 6h3v1h-3zM2 7h8v1h-8zM3 8h6v1h-6zM3 9h2v1h-2zM7 9h2v1h-2z',
  },
  rifle: {
    w: 16,
    h: 7,
    d: 'M7 1h4v1h-4zM0 2h14v1h-14zM0 3h15v1h-15zM0 4h4v1h-4zM6 4h2v1h-2zM10 4h6v1h-6zM0 5h3v1h-3zM6 5h2v1h-2zM0 6h2v1h-2zM6 6h2v1h-2z',
  },
  knife: {
    w: 16,
    h: 7,
    d: 'M4 1h5v1h-5zM2 2h7v1h-7zM0 3h9v1h-9zM3 4h6v1h-6zM6 5h3v1h-3zM9 0h2v7h-2zM11 2h1v3h-1zM12 3h1v1h-1zM13 2h1v3h-1zM14 3h1v1h-1zM15 1h1v5h-1z',
  },
  stimpak: {
    w: 16,
    h: 7,
    d: 'M0 1h1v5h-1zM1 3h4v1h-4zM4 1h1v5h-1zM5 2h7v1h-7zM5 4h7v1h-7zM5 3h2v1h-2zM8 3h1v1h-1zM10 3h1v1h-1zM12 2h1v3h-1zM13 3h3v1h-3z',
  },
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
