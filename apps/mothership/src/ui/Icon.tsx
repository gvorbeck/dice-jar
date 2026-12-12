// Pixel icons: one-pixel rectangles on a small grid, drawn crisp at any size. Decoration only, so screen readers skip them.
const ICONS = {
  logo: { w: 8, h: 7, d: 'M1 0h2v1H1zM5 0h2v1H5zM0 1h8v2H0zM1 3h6v1H1zM2 4h4v1H2zM3 5h2v1H3z' },
  strength: { w: 8, h: 8, d: 'M0 2h1v4h-1zM1 1h1v6h-1zM2 3h4v2h-4zM6 1h1v6h-1zM7 2h1v4h-1z' },
  speed: { w: 8, h: 8, d: 'M4 0h3v1h-3zM3 1h3v1h-3zM2 2h3v1h-3zM1 3h6v1h-6zM4 4h2v1h-2zM3 5h2v1h-2zM2 6h2v1h-2zM2 7h1v1h-1z' },
  intellect: {
    w: 8,
    h: 8,
    d: 'M2 0h4v1h-4zM1 1h2v1h-2zM4 1h3v1h-3zM0 2h3v1h-3zM4 2h4v1h-4zM0 3h2v1h-2zM3 3h2v1h-2zM6 3h2v1h-2zM0 4h4v1h-4zM5 4h3v1h-3zM1 5h6v1h-6zM3 6h2v1h-2zM3 7h2v1h-2z',
  },
  combat: { w: 8, h: 8, d: 'M0 1h7v1h-7zM0 2h8v1h-8zM0 3h7v1h-7zM2 4h1v1h-1zM4 4h3v1h-3zM4 5h2v1h-2zM4 6h2v1h-2zM4 7h2v1h-2z' },
  sanity: {
    w: 8,
    h: 8,
    d: 'M2 1h4v1h-4zM1 2h1v1h-1zM6 2h1v1h-1zM0 3h1v1h-1zM3 3h2v1h-2zM7 3h1v1h-1zM0 4h1v1h-1zM3 4h2v1h-2zM7 4h1v1h-1zM1 5h1v1h-1zM6 5h1v1h-1zM2 6h4v1h-4z',
  },
  fear: {
    w: 8,
    h: 8,
    d: 'M2 0h4v1h-4zM1 1h6v1h-6zM0 2h1v1h-1zM3 2h2v1h-2zM7 2h1v1h-1zM0 3h1v1h-1zM3 3h2v1h-2zM7 3h1v1h-1zM0 4h8v1h-8zM0 5h3v1h-3zM5 5h3v1h-3zM0 6h8v1h-8zM0 7h1v1h-1zM2 7h1v1h-1zM5 7h1v1h-1zM7 7h1v1h-1z',
  },
  body: { w: 8, h: 8, d: 'M1 1h2v1h-2zM5 1h2v1h-2zM0 2h8v1h-8zM0 3h8v1h-8zM1 4h6v1h-6zM2 5h4v1h-4zM3 6h2v1h-2z' },
  trauma: {
    w: 13,
    h: 10,
    d: 'M6 0h1v1h-1zM5 1h3v1h-3zM5 2h1v1h-1zM7 2h1v1h-1zM4 3h2v1h-2zM7 3h2v1h-2zM4 4h1v1h-1zM6 4h1v1h-1zM8 4h1v1h-1zM3 5h2v1h-2zM6 5h1v1h-1zM8 5h2v1h-2zM3 6h2v1h-2zM6 6h1v1h-1zM8 6h2v1h-2zM2 7h3v1h-3zM8 7h3v1h-3zM2 8h4v1h-4zM7 8h4v1h-4zM1 9h11v1h-11z',
  },
  figure: {
    w: 11,
    h: 15,
    d: 'M4 0h3v1h-3zM3 1h5v1h-5zM3 2h1v1h-1zM7 2h1v1h-1zM3 3h5v1h-5zM4 4h3v1h-3zM2 5h7v1h-7zM1 6h9v1h-9zM0 7h2v1h-2zM3 7h5v1h-5zM9 7h2v1h-2zM0 8h2v1h-2zM3 8h5v1h-5zM9 8h2v1h-2zM0 9h2v1h-2zM3 9h5v1h-5zM9 9h2v1h-2zM3 10h5v1h-5zM3 11h2v1h-2zM6 11h2v1h-2zM3 12h2v1h-2zM6 12h2v1h-2zM3 13h2v1h-2zM6 13h2v1h-2zM2 14h3v1h-3zM6 14h3v1h-3z',
  },
  skull: {
    w: 7,
    h: 7,
    d: 'M1 0h5v1h-5zM0 1h7v1h-7zM0 2h1v1h-1zM3 2h1v1h-1zM6 2h1v1h-1zM0 3h1v1h-1zM3 3h1v1h-1zM6 3h1v1h-1zM0 4h3v1h-3zM4 4h3v1h-3zM1 5h5v1h-5zM1 6h1v1h-1zM3 6h1v1h-1zM5 6h1v1h-1z',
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
