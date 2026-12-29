import { memo, useId, type ReactNode } from 'react';
import { cn } from '@dice-jar/browser';
import { parseInlineMarkdown, parseMarkdown } from '@/lib/parseMarkdown';
import type { MoveBlock, MoveDefinition } from '@/model';
import { Divider, Heading, Icon, List, Text } from '@/ui';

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
      <Heading as="h3" size="label" id={id}>
        {title}
      </Heading>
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
        <Text font="serif" color="muted" leading="tight">
          {block.text}
        </Text>
      </div>
    );
  if (block.kind === 'list') return <List variant="bullet" indent={block.indent} items={block.items} />;
  return <List variant="bullet" items={block.items.map((x) => x.label)} />; // the boxes of the move, to read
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
