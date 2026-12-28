import { firestoreRules } from '@dice-jar/firebase/rules';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { MAX_LINE, schema } from '../src/model/character';

// Step 2b moves this file to src/ and writes firestore.rules from it.
it('firestore.rules comes from the schemas', async () => {
  await expect(
    firestoreRules([
      {
        collection: 'characters',
        field: 'character',
        maxKeys: 30,
        schema,
        card: schema.pick({ name: true, hp: true, hpMax: true }).extend({ className: z.string().max(MAX_LINE) }),
      },
    ]),
  ).toMatchFileSnapshot('../firestore.rules');
});
