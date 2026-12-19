import type { ReactNode } from 'react';
import { cn } from '@dice-jar/cn';

// Small shared pieces with no react-aria, so the landing and game pages can use them without the form-control chunk.

/** SectionTitle: the title over a huge numeral, closed by a slab bar. `id` labels the section. */
export const SectionTitle = ({ index, id, kicker, children }: { index?: string; id: string; kicker?: string; children: ReactNode }) => (
  <div className="section">
    {index && (
      <span className="section__num" aria-hidden>
        {index}
      </span>
    )}
    <h2 className="section__title" id={id}>
      {children}
    </h2>
    {kicker && <span className="section__kicker micro-label">{kicker}</span>}
  </div>
);

/** A condition, always with its word so color never carries it alone. */
export const Tag = ({ children, variant, glyph }: { children: string; variant: 'signal' | 'gore'; glyph: string }) => (
  <span className="tag" data-variant={variant}>
    <span className="tag__glyph" aria-hidden>
      {glyph}
    </span>
    {children}
  </span>
);

/** A roll's detail with "success" in green and "failure" in pink. The words stay, so colour never carries it alone. */
export const Outcome = ({ text }: { text: string }) => (
  <>
    {text.split(/\b(success|failure)\b/).map((part, i) =>
      i % 2 ? (
        <span key={i} className="outcome" data-outcome={part}>
          {part}
        </span>
      ) : (
        part
      ),
    )}
  </>
);

/** One word across something that has ended. */
export const Stamp = ({ children, className }: { children: string; className?: string }) => {
  const cx = cn('rubber-stamp', 'rubber-stamp--signal', className);
  return <span className={cx}>{children}</span>;
};
