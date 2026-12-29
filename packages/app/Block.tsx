import type { ReactNode } from 'react';
import { Button } from '@dice-jar/browser';
import { Glyph } from './Glyph';

/**
 * One titled part of a page. `current` marks the open one, for a stylesheet that shows one at a time. `missing` is what the player has
 * still to do, and `ask` is the short text for it. `onFold`: the section folds, and `folded` says how, for the stylesheet.
 */
export const Block = ({
  id,
  title,
  source,
  current,
  missing,
  ask,
  folded,
  onFold,
  children,
}: {
  id: string;
  title: string;
  source?: string | undefined;
  current?: boolean;
  missing?: string | false | undefined;
  ask?: string | undefined;
  folded?: 'picks' | 'all' | false | undefined;
  onFold?: (() => void) | false | undefined;
  children: ReactNode;
}) => (
  <section
    className="section"
    data-section={id}
    data-current={current || undefined}
    data-folded={folded || undefined}
    aria-labelledby={`section-${id}`}
  >
    <h2 className="section__title" id={`section-${id}`} tabIndex={-1}>
      {title}
    </h2>
    {missing && ask && <span className="section__ask">({ask})</span>}
    {source && <small className="section__source">{source}</small>}
    {missing && (
      <span className="section__missing" role="img" aria-label={missing} title={missing}>
        <Glyph name="warning" />
      </span>
    )}
    {onFold && (
      <Button
        className="section__fold"
        icon={<Glyph name="chevron" />}
        aria-expanded={!folded}
        aria-label={`${folded ? 'Expand' : 'Collapse'} ${title}`}
        onPress={onFold}
      />
    )}
    <div className="section__body">{children}</div>
  </section>
);
