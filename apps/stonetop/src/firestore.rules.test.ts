import { firestoreRules } from '@dice-jar/firebase/rules';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { characterSchema, gameSchema, LIMITS, rollSchema, threatSchema } from './lib/documentSchemas';

const number = z.number().nullish();
const own = { id: z.string().max(1500), order: z.number() }; // the rules also compare `id` with the ID of the document

// firestore.rules is written from the schemas. After a change of a schema: `npx vitest run src/firestore.rules.test.ts -u`, then read the diff.
it('firestore.rules comes from the schemas', async () => {
  await expect(
    firestoreRules(
      [
        {
          collection: 'characters',
          schema: characterSchema.extend({
            level: z.number().min(0).max(LIMITS.level),
            data: z.record(z.string(), z.unknown()).meta({ maxProperties: LIMITS.sheetFields }).optional(),
            ...own,
          }),
        },
        {
          collection: 'rolls', // a roll is changed in place, and a restore deletes the rolls
          schema: rollSchema.extend({ mode: z.enum(['normal', 'adv', 'dis']).optional(), mod: number, total: number, ...own }),
        },
        { collection: 'threats', schema: threatSchema.extend(own) },
      ],
      {
        // A restore moves the rolls and the threats to their own documents, and sets the last two fields itself.
        game: gameSchema.omit({ diceRolls: true, threatList: true }).extend({
          name: z.string().max(1_000_000), // shortcut: no real limit (a document holds 1 MiB), upgrade: with the sizes of issue #329
          characters: z.array(z.unknown()).max(0),
          schemaVersion: z.literal(2),
          restoreToken: z.unknown().optional(),
        }),
        log: false,
        seats: 'characters',
      },
    ),
  ).toMatchFileSnapshot('../firestore.rules');
});
