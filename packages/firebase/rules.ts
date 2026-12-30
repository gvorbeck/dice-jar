import type { ZodObject } from 'zod';
import { MAX_DETAIL, MAX_LABEL, MAX_TOTAL } from './limits';

/** One kind of record of a game. `card` holds the summary fields beside the record, `schema` the record itself. */
export interface RecordRules {
  collection: string;
  field: string;
  schema: ZodObject;
  card: ZodObject;
  /** Allows any keys up to this number, for stored sheets that still hold a field of an older version. Absent: only the keys of the schema. */
  maxKeys?: number;
}

interface Json {
  type?: string;
  const?: unknown;
  enum?: unknown[];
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
  object: ['properties', 'required', 'additionalProperties'],
};
const text = (v: unknown) => (typeof v === 'string' ? `'${v.replace(/['\\]/g, '\\$&')}'` : String(v));

const clauses = (at: string, json: Json, maxKeys?: number): string[] => {
  const stop = (why: string): never => {
    throw new Error(`firestore.rules: ${at} ${why}`);
  };
  const limit = (key: string) => {
    const n = json[key];
    return typeof n === 'number' && Math.abs(n) < Number.MAX_SAFE_INTEGER ? n : stop(`has no ${key}`);
  };
  if ('const' in json) return [`${at} == ${text(json.const)}`];
  if (json.enum) return [`${at} in [${json.enum.map(text).join(', ')}]`];
  const known = KNOWN[json.type ?? ''] ?? stop(`has a type that the rules cannot check: ${JSON.stringify(json)}`);
  const unknown = Object.keys(json).filter((k) => k !== 'type' && k !== '$schema' && !known.includes(k));
  if (unknown.length) stop(`has ${unknown.join(', ')}, which the rules cannot check`);
  if (json.type === 'boolean') return [`${at} is bool`];
  if (json.type === 'string') {
    const min = 'minLength' in json ? ` && ${at}.size() >= ${limit('minLength')}` : '';
    return [`${at} is string${min} && ${at}.size() <= ${limit('maxLength')}`];
  }
  if (json.type === 'array') return [`${at} is list && ${at}.size() <= ${limit('maxItems')}`];
  if (json.type === 'integer') return [`${at} is int && ${at} >= ${limit('minimum')} && ${at} <= ${limit('maximum')}`];
  const fields = Object.entries(json.properties ?? stop('has no fixed keys'));
  return [
    `${at} is map`,
    maxKeys ? `${at}.keys().size() <= ${maxKeys}` : `${at}.keys().hasOnly([${fields.map(([k]) => text(k)).join(', ')}])`,
    ...fields.flatMap(([k, v]) => {
      const checks = clauses(`${at}.${k}`, v);
      return json.required?.includes(k) ? checks : [`(!(${text(k)} in ${at}) || (${checks.join(' && ')}))`];
    }),
  ];
};
const read = (at: string, schema: ZodObject, maxKeys?: number) =>
  clauses(
    at,
    schema.toJSONSchema({
      // A refinement has no JSON form, and zod drops it without a message.
      override: ({ zodSchema, path }) => {
        if (zodSchema._zod.def.checks?.some((c) => c._zod.def.check === 'custom'))
          throw new Error(`firestore.rules: ${at} ${path.join('.')} has a refine, which the rules cannot check`);
      },
    }) as Json,
    maxKeys,
  );

const NEW = 'request.resource.data';
const validator = (r: RecordRules) => `valid${r.field[0]!.toUpperCase()}${r.field.slice(1)}`;
const check = (r: RecordRules) => `
    function ${validator(r)}(c) {
      return ${read('c', r.schema, r.maxKeys).join('\n        && ')};
    }
`;
const match = (r: RecordRules) => `
      match /${r.collection}/{id} {
        // Anyone who can enter the game can already overwrite a record, so deleting adds no new power.
        allow read, delete: if canEnter(gameId);
        allow create, update: if canEnter(gameId) && gameExists(gameId)
          && ${NEW}.keys().hasOnly([${[...Object.keys(r.card.shape), r.field, 'createdAt', 'updatedAt'].map(text).join(', ')}])
          && ${read(NEW, r.card).slice(2).join('\n          && ')}
          && ${validator(r)}(${NEW}.${r.field})
          && ${NEW}.createdAt is number
          && ${NEW}.updatedAt is number;
      }
`;

/** The whole firestore.rules of a game: who may enter, the roll log, and one validator per record, from its schema. */
export const firestoreRules = (records: RecordRules[]) => `rules_version = '2';

// Written by packages/firebase/rules.ts from the schemas of the app. Do not edit: change the schema or that file, then run the test of the app with -u.
service cloud.firestore {
  match /databases/{database}/documents {
    // No accounts: a game is gated by its hard-to-guess ID, and a locked game also by its password. Anyone who can enter it can
    // read and write that game and delete its records, but cannot list games or delete anything else (cleanup goes through admin
    // scripts). Writes are shape-checked, so a document can't be stuffed with arbitrary keys and the roll log can't hold impossible
    // totals. Rules can't count children or measure bytes, so the number of records and rolls per game is not capped here
    // (turn on App Check: see VITE_APPCHECK_SITE_KEY in .env.example).
    // shortcut: a list is checked for its length only (rules can't walk a list); the 1 MiB document limit is the cap.
${records.map(check).join('')}
    // A locked game (\`locked\`, set by a premium Function) lets in only the browsers in its members list. Members and locks/{gameId}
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
      return exists(/databases/$(database)/documents/games/$(gameId));
    }

    match /games/{gameId} {
      allow get: if resource == null || !resource.data.get('locked', false) || isMember(gameId);
      allow list: if false;
      allow create: if request.resource.data.keys().hasOnly(['createdAt', 'schemaVersion'])
        && request.resource.data.createdAt is number
        && request.resource.data.schemaVersion is number;
      allow update, delete: if false;
${records.map(match).join('')}
      // Append-only roll log.
      match /rolls/{rollId} {
        allow read: if canEnter(gameId);
        allow create: if canEnter(gameId) && gameExists(gameId) && request.resource.data.keys().hasOnly(['characterId', 'characterName', 'label', 'detail', 'total', 'createdAt'])
          && request.resource.data.characterId is string && request.resource.data.characterId.size() > 0 && request.resource.data.characterId.size() <= 40
          && request.resource.data.characterName is string && request.resource.data.characterName.size() <= 100
          && request.resource.data.label is string && request.resource.data.label.size() > 0 && request.resource.data.label.size() <= ${MAX_LABEL}
          && request.resource.data.detail is string && request.resource.data.detail.size() <= ${MAX_DETAIL}
          && request.resource.data.total is int && request.resource.data.total >= -${MAX_TOTAL} && request.resource.data.total <= ${MAX_TOTAL}
          && request.resource.data.createdAt == request.time;
        allow update, delete: if false;
      }
    }
  }
}
`;
