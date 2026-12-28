import { useId, type ReactNode } from 'react';
import { ScrollRegion } from '@/ui/ScrollRegion';

/** Text on the left, and a value on the right. `warn` marks a line that needs attention. */
interface Line {
  left: ReactNode;
  right?: ReactNode;
  warn?: boolean;
}
export interface BoxRow extends Line {
  key: string;
  lines?: Line[];
}

/** One box of the Handler: a title, a page of the book and rows. `scroll` caps its height. */
export function Box({ title, page, rows, scroll }: { title: string; page: string; rows: BoxRow[]; scroll?: boolean }) {
  const id = useId();
  const list = (
    <ul className="box__rows">
      {rows.map((r) => (
        <li key={r.key}>
          {[r, ...(r.lines ?? [])].map((l, i) => (
            <div key={i} className="box__pair" data-warn={l.warn || undefined}>
              <span>{l.left}</span> {l.right !== undefined && <span>{l.right}</span>}
            </div>
          ))}
        </li>
      ))}
    </ul>
  );
  return (
    <section className="box" aria-labelledby={id}>
      <h3 className="box__title" id={id}>
        {title}
      </h3>
      <small>{page}</small>
      {scroll ? <ScrollRegion label={`${title} (scrolls)`}>{list}</ScrollRegion> : list}
    </section>
  );
}
