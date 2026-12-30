import { z, type ZodObject } from 'zod';
import { FREE_CHARACTERS, GRACE_DAYS, MAX_DETAIL, MAX_LABEL, MAX_TOTAL } from './limits';

/** One kind of document of a game: a collection, and the schema of what it holds. `schema.meta({ maxProperties })` allows any keys up to a number. */
export interface RecordRules {
  collection: string;
  schema: ZodObject;
  /** The field that holds the record, with the summary fields beside it. Absent: the document is the record, with its own ID in `id`. */
  beside?: { field: string; card: ZodObject };
}

/** What one game has and another does not. */
interface Extra {
  /** The fields of a game document that a browser may write, with the version as a literal. Absent: a browser only makes the game. */
  game?: ZodObject;
  /** A line of the roll log, without its time. `false`: the rolls are one of the records. */
  log?: ZodObject | false;
  /** Collections that only a Function writes. */
  readOnly?: string[];
  /** The collection that the limit of a free game counts (packages/supporter/seats.ts). */
  seats?: string;
}

interface Json {
  type?: string | string[];
  const?: unknown;
  enum?: unknown[];
  anyOf?: Json[];
  properties?: Record<string, Json>;
  required?: string[];
  [key: string]: unknown;
}

/** The parts of a JSON schema that `clauses` turns into a rule. Any other part stops it, so no limit is lost without a message. */
const KNOWN: Record<string, string[]> = {
  boolean: [],
  string: ['maxLength', 'minLength'],
  array: ['maxItems', 'items'],
  integer: ['minimum', 'maximum'],
  number: ['minimum', 'maximum'],
  object: ['properties', 'required', 'additionalProperties', 'maxProperties', 'propertyNames'],
};
const text = (v: unknown) => (typeof v === 'string' ? `'${v.replace(/['\\]/g, '\\$&')}'` : String(v));

const clauses = (at: string, json: Json): string[] => {
  const stop = (why: string): never => {
    throw new Error(`firestore.rules: ${at} ${why}`);
  };
  const limit = (key: string) => {
    const n = json[key];
    return typeof n === 'number' && Math.abs(n) < Number.MAX_SAFE_INTEGER ? n : stop(`has no ${key}`);
  };
  if ('const' in json) return [`${at} == ${text(json.const)}`];
  if (json.enum) return [`${at} in [${json.enum.map(text).join(', ')}]`];
  // A value that can be null comes as `type: ['number', 'null']` or as `anyOf` with a null.
  const { type, anyOf, ...rest } = json;
  const [some, none] = Array.isArray(type) ? type.map((t) => ({ ...rest, type: t })) : (anyOf ?? []);
  if (some && none?.type === 'null') return [`(${at} == null || (${clauses(at, some).join(' && ')}))`];
  if (Object.keys(json).every((k) => k === '$schema')) return []; // z.unknown(): only the key is allowed
  const known = KNOWN[String(type)] ?? stop(`has a type that the rules cannot check: ${JSON.stringify(json)}`);
  const unknown = Object.keys(json).filter((k) => k !== 'type' && k !== '$schema' && !known.includes(k));
  if (unknown.length) stop(`has ${unknown.join(', ')}, which the rules cannot check`);
  if (json.type === 'boolean') return [`${at} is bool`];
  if (json.type === 'string') {
    const min = 'minLength' in json ? ` && ${at}.size() >= ${limit('minLength')}` : '';
    return [`${at} is string${min} && ${at}.size() <= ${limit('maxLength')}`];
  }
  if (json.type === 'array') return [`${at} is list && ${at}.size() <= ${limit('maxItems')}`];
  if (json.type === 'integer') return [`${at} is int && ${at} >= ${limit('minimum')} && ${at} <= ${limit('maximum')}`];
  if (json.type === 'number') {
    const min = 'minimum' in json ? ` && ${at} >= ${limit('minimum')}` : '';
    const max = 'maximum' in json ? ` && ${at} <= ${limit('maximum')}` : '';
    return [`${at} is number${min}${max}`];
  }
  const any = 'maxProperties' in json;
  if (!any && !json.properties) stop('has no maxProperties');
  const fields = Object.entries(json.properties ?? {});
  return [
    `${at} is map`,
    any ? `${at}.keys().size() <= ${limit('maxProperties')}` : `${at}.keys().hasOnly([${fields.map(([k]) => text(k)).join(', ')}])`,
    ...fields.flatMap(([k, v]) => {
      const checks = clauses(`${at}.${k}`, v);
      return json.required?.includes(k) || !checks.length ? checks : [`(!(${text(k)} in ${at}) || (${checks.join(' && ')}))`];
    }),
  ];
};
const read = (at: string, schema: ZodObject) =>
  clauses(
    at,
    schema.toJSONSchema({
      // A refinement has no JSON form, and zod drops it without a message.
      override: ({ zodSchema, path }) => {
        if (zodSchema._zod.def.checks?.some((c) => c._zod.def.check === 'custom'))
          throw new Error(`firestore.rules: ${at} ${path.join('.')} has a refine, which the rules cannot check`);
      },
    }) as Json,
  );

const NEW = 'request.resource.data';
const all = (checks: string[]) => checks.join('\n        && ');
const keysOf = (schema: ZodObject, ...more: string[]) => `[${[...Object.keys(schema.shape), ...more].map(text).join(', ')}]`;
const cap = (word: string) => word[0]!.toUpperCase() + word.slice(1);
/** A document that keeps a field of an older version still saves: a write is checked for the keys that it changes. */
const changes = (schema: ZodObject) => `${NEW}.diff(resource.data).affectedKeys().hasOnly(${keysOf(schema)})`;

const validator = ({ collection, beside }: RecordRules) => `valid${cap(beside?.field ?? collection)}`;
const check = (r: RecordRules) => `
    function ${validator(r)}(c) {
      return ${all(r.beside ? read('c', r.schema) : read('c', r.schema).slice(2))};
    }
`;
const match = (r: RecordRules, seats?: string) => {
  const seat = r.collection === seats ? '(resource != null || hasSeat(gameId, id)) && ' : '';
  const { beside } = r;
  if (!beside)
    return `
      match /${r.collection}/{id} {
        allow read: if canEnter(gameId);
        allow create: if ${seat && 'hasSeat(gameId, id) && '}canEnter(gameId) && gameExists(gameId) && ${NEW}.id == id && ${validator(r)}(${NEW})
          && ${NEW}.keys().hasOnly(${keysOf(r.schema)});
        allow update: if canEnter(gameId) && gameExists(gameId) && ${NEW}.id == id && ${validator(r)}(${NEW})
          && ${changes(r.schema)};
        allow delete: if canEnter(gameId) && gameExists(gameId);
      }
`;
  return `
      match /${r.collection}/{id} {
        // Anyone who can enter the game can already overwrite a record, so deleting adds no new power.
        allow read, delete: if canEnter(gameId);
        allow create, update: if ${seat}canEnter(gameId) && gameExists(gameId)
          && ${NEW}.keys().hasOnly(${keysOf(beside.card, beside.field, 'createdAt', 'updatedAt')})
          && ${read(NEW, beside.card).slice(2).join('\n          && ')}
          && ${validator(r)}(${NEW}.${beside.field})
          && ${NEW}.createdAt is number
          && ${NEW}.updatedAt is number;
      }
`;
};

/** A line of the log, as `logRoll` in index.ts writes it. */
const LINE = z.object({
  characterId: z.string().min(1).max(40),
  characterName: z.string().max(100),
  label: z.string().min(1).max(MAX_LABEL),
  detail: z.string().max(MAX_DETAIL),
  total: z.number().int().min(-MAX_TOTAL).max(MAX_TOTAL),
});
const logOf = (line: ZodObject) => `
      // Append-only roll log.
      match /rolls/{rollId} {
        allow read: if canEnter(gameId);
        allow create: if canEnter(gameId) && gameExists(gameId) && ${NEW}.keys().hasOnly(${keysOf(line, 'createdAt')})
          && ${read(NEW, line).slice(2).join('\n          && ')}
          && ${NEW}.createdAt == request.time;
        allow update, delete: if false;
      }
`;

/** The game document: made once, or also saved by the browser when it holds a record of its own. */
const gameRules = (game?: ZodObject) =>
  game
    ? `allow create: if validGame(${NEW}) && ${NEW}.keys().hasOnly(${keysOf(game)});
      allow update: if canEnter(gameId) && isCurrent(resource.data) && validGame(${NEW})
        && ${changes(game)};
      allow delete: if false;`
    : `allow create: if ${NEW}.keys().hasOnly(['createdAt', 'schemaVersion'])
        && ${NEW}.createdAt is number
        && ${NEW}.schemaVersion is number;
      allow update, delete: if false;`;
const versionOf = (game: ZodObject) => (read('data', game.pick({ schemaVersion: true }))[2] ?? '').replace(/.* == /, '');
const gameChecks = (game: ZodObject) => `
    // A tab that still runs an old build gets an error, and does not save into fields that nothing reads any more.
    function isCurrent(data) {
      return data.get('schemaVersion', 1) == ${versionOf(game)};
    }
    function validGame(data) {
      return ${all(read('data', game).slice(2))};
    }
`;

/** Read for a new record only. A game that no Function has counted yet has no limit. */
const SEAT = `
    // A free game holds ${FREE_CHARACTERS} characters, and premium lifts the limit. Rules cannot count, so a Function counts into seats/{gameId}
    // (packages/supporter/seats.ts). The count comes a moment late, so one more passes: a player can delete a character and add another at once.
    // A deleted character can come back (Undo). Premium gets ${GRACE_DAYS} days of grace: a device that was offline sends late.
    function hasSeat(gameId, id) {
      let seats = /databases/$(database)/documents/seats/$(gameId);
      return !exists(seats) || get(seats).data.held <= ${FREE_CHARACTERS} || id in get(seats).data.ids
        || get(/databases/$(database)/documents/games/$(gameId)).data.get('supporterUntil', 0) > request.time.toMillis() - ${GRACE_DAYS * 86_400_000};
    }
`;

/** The whole firestore.rules of a game: who may enter, the roll log, and one validator per record, from its schema. */
export const firestoreRules = (records: RecordRules[], { game, log = LINE, readOnly = [], seats }: Extra = {}) => `rules_version = '2';

// Written by packages/firebase/rules.ts from the schemas of the app. Do not edit: change the schema or that file, then run the test of the app with -u.
service cloud.firestore {
  match /databases/{database}/documents {
    // No accounts: a game is gated by its hard-to-guess ID, and a locked game also by its password. Anyone who can enter it can
    // read and write that game and delete its records, but cannot list games or delete anything else (cleanup goes through admin
    // scripts). Writes are shape-checked, so a document can't be stuffed with arbitrary keys and the roll log can't hold impossible
    // totals. Rules can't count children or measure bytes, so the number of records and rolls per game is not capped here
    // (turn on App Check: see VITE_APPCHECK_SITE_KEY in .env.example). A collection with no match here is for the Functions only.
    // shortcut: a list is checked for its length only (rules can't walk a list); the 1 MiB document limit is the cap.
${game ? gameChecks(game) : ''}${records.map(check).join('')}
    // A locked game (\`locked\`, set by a Function) lets in only the browsers in its members list. Members and locks/{gameId}
    // (the password) have no match here, so no browser reads or writes them.
    function isMember(gameId) {
      return request.auth != null && exists(/databases/$(database)/documents/games/$(gameId)/members/$(request.auth.uid));
    }
    function canEnter(gameId) {
      let game = /databases/$(database)/documents/games/$(gameId);
      return !exists(game) || !get(game).data.get('locked', false) || isMember(gameId);
    }

    // A page makes the game before anything in it. Without this, anyone could write under an ID that has no game.
    function gameExists(gameId) {
      ${
        game
          ? 'return isCurrent(get(/databases/$(database)/documents/games/$(gameId)).data);'
          : 'return exists(/databases/$(database)/documents/games/$(gameId));'
      }
    }
${seats ? SEAT : ''}
    match /games/{gameId} {
      allow get: if resource == null || !resource.data.get('locked', false) || isMember(gameId);
      allow list: if false;
      ${gameRules(game)}
${records.map((r) => match(r, seats)).join('')}${readOnly
  .map(
    (name) => `
      match /${name}/{id} {
        allow read: if canEnter(gameId);
        allow write: if false;
      }
`,
  )
  .join('')}${log ? logOf(log) : ''}    }
  }
}
`;
