import type { AnyRecord, Game, RecordDef, RecordView } from './types';

export { startApp } from './App';
export { Action, Facts, Form, Items, Picks, Row, Score, type Fact, type PickOption } from './controls';
export { Block } from './Block';
export { Dice } from './Dice';
export { Frame, Notice } from './Frame';
export { Glyph } from './Glyph';
export { NameTitle } from './NameTitle';
export { Refusal, useGameDoc, useRecords, useRolls, type Stored } from './records';
export { RollDetail } from './RollDetail';
export { useSectionProps } from './useSectionProps';
export type {
  GameRoll,
  AnyRecord,
  Bound,
  CardsProps,
  HomeProps,
  Panel,
  Paths,
  Result,
  Section,
  SectionProps,
  StartProps,
  Store,
  TitleProps,
} from './types';

export const defineGame = (game: Game) => game;
export const defineView = <R, S>(view: RecordView<R, S>) => view;
export const defineRecord = <R, S>({ view, card, ...rest }: RecordDef<R, S>): AnyRecord => ({
  ...rest,
  card: (summary, stored) => card(summary as S, stored), // the page wrote it, from `summary` of the view
  load: async () => {
    const [{ default: v }, { openView }] = await Promise.all([view(), import('./RecordPage')]);
    // The page title is the title of the card, from the document as the store writes it.
    return openView(
      v,
      rest.noun.toLowerCase(),
      (record) => {
        const summary = v.summary(record);
        return card(summary, Object.assign({}, summary, rest.field ? { [rest.field]: record } : record)).title;
      },
      rest.field,
    );
  },
});
