import { memo, useId, type ReactNode } from 'react';
import { cn } from '@dice-jar/browser';
import { parseInlineMarkdown, parseMarkdown } from './markdown';
import type { MoveBlock, MoveDefinition } from '@/model';
import { Icon } from './Icon';

// The sheet draws again on each key, and it holds the text of each move. The parts here take plain values, so `memo` keeps what is drawn.

/** A line of the book with its marks, for the label of a control. */
export const Marked = memo(({ children }: { children: string }) => <span className="marked">{parseInlineMarkdown(children)}</span>);

/** The diamonds of a load, as the box itself. A screen reader does not read the diamonds: `children` says what the box is. */
export const Weight = ({ of, on = false, children }: { of: number; on?: boolean; children?: string }) => (
  <>
    <span className="weight">{parseInlineMarkdown((on ? '◈' : '◊').repeat(of))}</span>
    {children && <Said>{children}</Said>}
  </>
);

/** Text of the book with its marks: paragraphs, lists and tables. */
export const Book = memo(({ children }: { children: string }) => children && <div className="book">{parseMarkdown(children)}</div>);

/** One paragraph of the book. `small`: a remark beside the controls. */
export const Prose = memo(({ small, children }: { small?: boolean; children: string }) => (
  <p className="prose" data-size={small ? 'small' : undefined}>
    {parseInlineMarkdown(children)}
  </p>
));

/** `steps`: the items have numbers. */
export function List({ steps, items }: { steps?: boolean; items: readonly ReactNode[] }) {
  const Tag = steps ? 'ol' : 'ul';
  return (
    <Tag className="list">
      {items.map((x, i) => (
        <li key={i}>{typeof x === 'string' ? <Marked>{x}</Marked> : x}</li>
      ))}
    </Tag>
  );
}

/** A line between two parts of a section. */
export const Divider = () => <hr className="divider" />;

/** How heavy the load is now. The page reads a change out. */
export const LoadBadge = ({ band, children }: { band: string; children: string }) => (
  <span className="load-now" data-load={band} aria-live="polite">
    {parseInlineMarkdown(children)}
  </span>
);

/** A small title over controls. */
export const Label = ({ id, children }: { id?: string; children: ReactNode }) => (
  <h3 id={id} className="label">
    {children}
  </h3>
);

/** The picks of a folded section, as one line. The stylesheet hides it while the section is open. */
export const Summary = ({ children }: { children: string }) => <p className="summary">{children}</p>;

/** Controls that wait until the player picks the thing that they belong to. The browser turns off all that a fieldset holds. */
export const Idle = ({ off, children }: { off: boolean; children: ReactNode }) => (
  <fieldset className="idle" disabled={off}>
    {children}
  </fieldset>
);

/** Words that only a screen reader gets. */
export const Said = ({ children }: { children: ReactNode }) => <span className="sr-only">{children}</span>;

/** A fact of the book in one line: "Armor 1". */
export const Fact = ({ label, children }: { label: string; children: string }) => (
  <p className="fact">
    <span className="fact__label">{label}</span> <Marked>{children}</Marked>
  </p>
);

/** The name of a part of a section. */
export const Name = ({ children }: { children: ReactNode }) => <h3 className="name">{children}</h3>;

/** Controls under a small title of their own. */
export function Titled({ title, className, children }: { title: string; className?: string; children: ReactNode }) {
  const id = useId();
  const cx = cn('titled', className);
  return (
    <div role="group" aria-labelledby={id} className={cx}>
      <Label id={id}>{title}</Label>
      {children}
    </div>
  );
}

/** The line that tells the player to act on the sheet now. */
export const Ready = ({ children }: { children: string }) => <p className="level-up">{children}</p>;

/** Where a text comes from. */
export const Citation = ({ children }: { children: string }) => <small className="move__citation">{children}</small>;

/** One block of a move, as the book sets it. */
export const Block = memo(({ block }: { block: MoveBlock }) => {
  if (block.kind === 'divider') return <Divider />;
  if (block.kind === 'para')
    return (
      <div className="move__text" data-indent={block.indent || undefined}>
        {block.icon && <Icon name={block.icon} size="small" />}
        <Prose>{block.text}</Prose>
      </div>
    );
  const items = block.items.map((x) => (typeof x === 'string' ? x : x.label)); // the boxes of the move, to read
  return (
    <div data-indent={(block.kind === 'list' && block.indent) || undefined}>
      <List items={items} />
    </div>
  );
});

/** A move to read: no box and no roll. */
export const Rules = ({ move }: { move: MoveDefinition }) => (
  <div className="move">
    <div className="move__head">
      <Name>{move.name}</Name>
    </div>
    <div className="move__body">
      {move.body?.map((block, i) => (
        <Block key={i} block={block} />
      ))}
      {move.citation && <Citation>{move.citation}</Citation>}
    </div>
  </div>
);

/** What a box of the pack holds. Its diamonds are the box. */
export const Thing = ({ weight, on, children }: { weight: number; on: boolean; children: string }) => (
  <>
    <Weight of={weight} on={on} /> <Marked>{children}</Marked>
  </>
);
