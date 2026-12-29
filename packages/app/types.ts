import type { ComponentType, ReactNode } from 'react';
import type { CollectionReference, DocumentData, DocumentReference } from 'firebase/firestore';
import type { ZodType } from 'zod';
import type { Roll, RollDoc, sheetStore } from '@dice-jar/firebase';

/** A file that the browser loads when a page needs it. */
export type Load<T> = () => Promise<{ default: T }>;

/** What a rule did. The page applies `change`, shows the result and writes it to the roll log. */
export interface Result<R> {
  label: string;
  detail: string;
  /** A whole number. Absent: the page shows the result and does not log it. */
  total?: number;
  tone?: 'crit' | 'success' | 'partial' | 'failure' | 'fumble';
  /** Changes the draft and computes from it: `d.hp -= 3`. It never rolls, because React can call it twice. */
  change?: (draft: R) => void;
  /** Values for the older log of a game (`Game.rolls`). */
  log?: DocumentData;
}

/** The props that connect a control to one field: its value, its limits from the schema, and its change. */
export type Bound<T> = [T] extends [boolean]
  ? { selected: T; onChange: (value: boolean) => void }
  : { value: T; onChange: (value: T) => void; min?: number; max?: number };

/** What the page gives to every section. */
export interface SectionProps<R> {
  record: R;
  /** Connects a control to one field: `<Counter {...field('hp')} label="HP" />`. */
  field: <K extends keyof R & string>(name: K) => Bound<R[K]>;
  /** A plain change. It is saved and not logged. */
  up: (change: (draft: R) => void) => void;
  /** Does what a rule returned: `act(regainOmens(record))`. It is saved, shown and logged. */
  act: (result: Result<R>) => void;
}

export interface Section<R> {
  /** Unique in its list. CSS, tests and links use it. */
  id: string;
  title: string;
  /** The book page, shown as a small line. */
  source?: string;
  /** The link that opens this section. Default: the title. Sections with the same `tab` open together. false: always open, no link. */
  tab?: string | false;
  when?: (record: R) => boolean;
  /** What is still open. In a creator the step list marks the step, and the finish button waits. On a sheet the section has a warning mark. */
  missing?: (record: R) => string | false;
  /** On a sheet, beside the title while something is missing: "Choose 1". */
  ask?: string | ((record: R) => string);
  /**
   * The player can fold the section on a sheet, once nothing is missing. `picks`: only the choices that are made stay, and the section
   * folds itself when it is complete. `all`: only the title stays.
   */
  fold?: 'picks' | 'all';
  Body: ComponentType<SectionProps<R>>;
}

/** A section of the Game page that only this game has. It has no record of its own. */
export interface Panel extends Section<null> {
  /** Stands above the lists of the page, and not under the roll log. */
  first?: true;
  /** Shows only in a game with premium. In a build that sells none, every game has it. */
  premium?: true;
}

/** The heavy half of a record: its own file, loaded when a page needs it. */
export interface RecordView<R, S> {
  /** Reads a stored record, refuses a change that breaks a limit, and gives each control its limits. */
  schema: ZodType<R>;
  /** What "New" asks before it makes the record: a book ship, a free playbook. `cards` are the records of this kind that exist. */
  starts?: (cards: readonly S[]) => { value: string; label: string }[];
  empty: (start?: string) => R;
  isBlank: (record: R) => boolean;
  /** Puts a pencil at the title of the sheet, to change the name there. `of` gives the stored name, and `set` writes a new one. */
  name?: { of: (record: R) => string; set: (draft: R, name: string) => void; max: number };
  summary: (record: R) => S;
  /** Absent: the record opens as a sheet. `edit` is the button that opens the creator again. `done` is safe to run twice. */
  create?: { steps: Section<R>[]; finish: string; edit?: string; isDone: (record: R) => boolean; done: (draft: R) => void };
  sheet: Section<R>[];
  /** Draws the top of the page around the title, for a game that has more there. `children` is the title. Absent: the title. */
  Head?: ComponentType<{ record: R; children: ReactNode }>;
  /** Only for older data. Absent: `sheetStore`. */
  store?: (at: Paths) => Store<R>;
  /** Only for older files: reads the documents in a file. Absent: a file is the backup that every app writes. */
  fromFile?: FileReader;
}
/** Throws for a file that the app cannot read. A document whose `id` the game already has is not added again. */
type FileReader = (raw: unknown, gameId: string) => { id?: string | undefined; data: DocumentData }[];

export interface Paths {
  collection: (gameId: string) => CollectionReference;
  ref: (gameId: string, id: string) => DocumentReference;
}
type Sheets<R> = ReturnType<typeof sheetStore<R>>;
export type Store<R> = Pick<Sheets<R>, 'load' | 'save' | 'watch' | 'deleteIfBlank'> &
  Partial<Pick<Sheets<R>, 'fromBackup'>> & {
    create: (gameId: string, record: R, onRejected: (error: unknown) => void) => string | Promise<string>;
  };

export interface CardsProps {
  /** `card` is the inside of an element with the class `card`. */
  cards: { id: string; title: string; warn: boolean | undefined; card: ReactNode }[];
}

/** The question that "New" asks before it makes a record. */
export interface StartProps {
  /** What the player can pick, from `starts` of the view. */
  starts: { value: string; label: string }[];
  busy: boolean;
  error: ReactNode;
  onStart: (start: string) => void;
  onCancel: () => void;
}

export interface HomeProps {
  /** Makes a game and opens it. A typed name becomes its ID, with a random ending. */
  create: (name?: string) => Promise<unknown>;
  busy: boolean;
  error: ReactNode;
}

/** The light half: what the Home and Game pages need. */
export type RecordDef<R, S> = {
  path: string;
  noun: string;
  plural: string;
  /** Absent: the record is the document itself, beside its summary. */
  field?: string;
  /** Only for older data: the field that the list stands in order of. Absent: the time when a record was made. */
  order?: string;
  /** Draws the cards of the list on the Game page, for a game that does more with them. Absent: a plain list. */
  cards?: Load<ComponentType<CardsProps>>;
  /** The words of the "New" button and of an empty list, and the question before a new record, for a game that has its own. */
  add?: { label: string; none: string; Form: Load<ComponentType<StartProps>> };
  view: Load<RecordView<R, S>>;
  /** The page of the record has the live lists too (`useRecords`), for links to the others. Each list costs one read for each document. */
  lists?: true;
  /** A document of an older build can lack a value of the summary, so give each one a default. `stored` is the whole document as it came, for a value that is not in the summary: check it before use. */
  card: (summary: S, stored: DocumentData) => { title: string; lines: string[]; warn?: boolean };
} & (
  | { collection: string; single?: undefined }
  /** One for each game, stored in the game document. It has no list and no ID in its link, and `at.ref` gives the game document. */
  | { single: true; collection?: undefined }
);

/** A roll for the log. `data` is the `log` of its result. */
export type GameRoll = Roll & { data?: DocumentData };

export interface TitleProps {
  mark: ReactNode;
  premium: boolean;
}

/** What the light half of a game gives. */
export interface Game {
  app: string;
  site: { name: string; sep: string };
  /** The localStorage key of the games that this browser opened. Never change it: players lose their list. */
  recentKey: string;
  /** The words that a new game ID is made of. */
  idWords: () => Promise<readonly string[]>;
  words?: Partial<{ game: string; newGame: string; log: string }>;
  /** The first one is the character: the free limit counts it, and a backup holds it. */
  records: AnyRecord[];
  /** The art and the line of text at the top of the Home page. The page draws the name itself. */
  hero?: Load<ComponentType>;
  /** Draws the two sections of the Home page, for a game with its own way to make and open a game. Absent: one button, and one field. */
  home?: Load<ComponentType<HomeProps>>;
  /** Draws the top of the Game page, for a game that has a name. `mark` is the premium mark, and it stands in the `<h1>`. Absent: the word, the ID and the link. */
  title?: Load<ComponentType<TitleProps>>;
  /** Sections of the Game page that only this game has. They read other records with `useRecords`. */
  panels?: Load<Panel[]>;
  /** The game has a Discord bot in its `functions/`. */
  discord?: true;
  /** The game sells no premium and any game can have a password. Only the owner code resets one. */
  freePassword?: true;
  /** The game has its own backup, in `panels`. */
  ownBackup?: true;
  /** Only for older data: how the document of a game differs from the shared one. */
  doc?: {
    /** More fields of a new game. */
    fresh: () => DocumentData;
    /** False for a document that this build cannot read. The page then says so. */
    readable: (stored: DocumentData) => boolean;
  };
  /** Only for an older roll log. Absent: the shared one. */
  rolls?: {
    log: (rolls: CollectionReference, roll: GameRoll) => Promise<unknown>;
    read: (id: string, data: DocumentData) => RollDoc;
  };
  /** More of the header of every page: a news line, a switch between dark and light. */
  header?: ComponentType;
  /** The credits and the license text of the footer. Not loaded on demand: the text is always on the page. */
  legal: ComponentType;
}

/** A record as the shared pages see it. `defineRecord` makes it, so the types of one game stay inside. A game never writes this type. */
export interface AnyRecord extends Pick<
  RecordDef<never, never>,
  'path' | 'noun' | 'plural' | 'collection' | 'field' | 'order' | 'cards' | 'add' | 'single' | 'lists'
> {
  card: (summary: unknown, stored: DocumentData) => { title: string; lines: string[]; warn?: boolean };
  load: () => Promise<OpenView>;
}
export interface OpenView {
  starts: (cards: readonly unknown[]) => { value: string; label: string }[];
  empty: (start?: string) => unknown;
  /** Reads a stored record, as the store does. A draft has no store. */
  read: (stored: unknown) => unknown;
  store: (at: Paths) => Store<unknown>;
  fromFile?: FileReader | undefined;
  Page: ComponentType<OpenProps<unknown>>;
}

/** What an open record gets from the page that loaded it, or from a draft. */
export interface OpenProps<R> {
  /** The path of the record, for the stylesheet. */
  path: string;
  /** The record as it was loaded. */
  init: R;
  save: (record: R) => Promise<unknown>;
  /** Reports what someone else saved, with a merge into the open record. It stays the same function: a new one subscribes again. */
  watch: (onRemote: (remote: R, merge: (local: R) => R) => void) => () => void;
  deleteIfBlank: (isBlank: (record: R) => boolean) => Promise<void>;
  log: (roll: Omit<GameRoll, 'characterId'>) => Promise<unknown>;
  /** The link to the game. */
  back: ReactNode;
  canPrint: boolean;
}
