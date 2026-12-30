import type { ReactNode } from 'react';
import { parseInlineMarkdown, parseMarkdown } from '@/lib/parseMarkdown';
import type { MoveBlock, MoveDefinition } from '@/model';
import { Divider, Icon, List, Text } from '@/ui';

/** A line of the book with its marks, for the label of a control. */
export const Marked = ({ children }: { children: string }) => <span className="marked">{parseInlineMarkdown(children)}</span>;

/** Text of the book with its marks: paragraphs, lists and tables. */
export const Book = ({ children }: { children: string }) => children && <div className="book">{parseMarkdown(children)}</div>;

/** The name of a part of a section. */
export const Name = ({ children }: { children: ReactNode }) => <h3 className="name">{children}</h3>;

/** One block of a move, as the book sets it. */
export function Block({ block }: { block: MoveBlock }) {
  if (block.kind === 'divider') return <Divider />;
  if (block.kind === 'para')
    return (
      <div className="move__text" data-indent={block.indent || undefined}>
        {block.icon && <Icon name={block.icon} size="small" />}
        <Text>{block.text}</Text>
      </div>
    );
  if (block.kind === 'list') return <List variant="bullet" indent={block.indent} items={block.items} />;
  return <List variant="bullet" items={block.items.map((x) => x.label)} />; // the boxes of the move, to read
}

/** A move to read: no box and no roll. */
export const Rules = ({ move }: { move: MoveDefinition }) => (
  <div className="move">
    <Name>{move.name}</Name>
    {move.body?.map((block, i) => (
      <Block key={i} block={block} />
    ))}
    {move.citation && <small>{move.citation}</small>}
  </div>
);
