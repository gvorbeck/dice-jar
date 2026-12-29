// A list of things that the player writes in a dialog: people, places. Each one is a card with an Edit button.
import type { ReactNode } from 'react';
import { Hint } from '@dice-jar/browser';
import { Action, Row } from '@dice-jar/app';
import { Said } from './Rules';

/** What stands above such a list: what belongs in it, and the button that adds to it. */
export const Intro = ({ action, onAdd, children }: { action: string; onAdd: () => void; children: string }) => (
  <Row className="intro">
    <Hint>{children}</Hint>
    <Action className="btn--sm" onPress={onAdd}>
      {action}
    </Action>
  </Row>
);

/** Short texts in a row, each in a box. `linked`: they lead to another thing of the game. */
export const Pills = ({ items = [], linked }: { items: readonly string[] | undefined; linked?: boolean }) =>
  items.length > 0 && (
    <div className="pills" data-linked={linked}>
      {items.map((x) => (
        <span key={x}>{x}</span>
      ))}
    </div>
  );

type EntryProps = {
  name: string;
  /** Stands beside the name. */
  aside?: ReactNode;
  /** The card is dim, and a line goes through its name. */
  dim?: boolean | undefined;
  onEdit: () => void;
  /** More buttons, after Edit. */
  buttons?: ReactNode;
  children: ReactNode;
};
/** The inside of one card. The name and Remove come from the list. */
export const Entry = ({ name, aside, dim, onEdit, buttons, children }: EntryProps) => (
  <>
    <span className="entry__aside" data-dim={dim || undefined}>
      {aside}
    </span>
    <div className="entry">{children}</div>
    <div className="entry__buttons">
      <Action className="btn--quiet" onPress={onEdit}>
        Edit <Said>{name}</Said>
      </Action>
      {buttons}
    </div>
  </>
);

/** What a closed card shows: its name, and the lines that matter during play. */
export const Summary = ({ name, aside, text, next }: Record<'name', string> & Record<'aside' | 'text' | 'next', string | undefined>) => (
  <>
    <b>{name}</b> <small>{aside}</small>
    {text && <i>{text}</i>}
    {next && <em>Next: {next}</em>}
  </>
);
