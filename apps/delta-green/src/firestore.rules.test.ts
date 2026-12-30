import { firestoreRules } from '@dice-jar/firebase/rules';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { liveSchema } from './model/live';

const name = z.string().max(100);
const vital = z.number().min(0).max(999);
const some = z.array(z.unknown()).max(20);

// firestore.rules is written from the schemas. After a change of a schema: `npx vitest run src/firestore.rules.test.ts -u`, then read the diff.
it('firestore.rules comes from the schemas', async () => {
  await expect(
    firestoreRules(
      [
        {
          collection: 'agents',
          // Agents of older versions are stored as they were made, so the rules check only what every version has.
          schema: z.object({ version: z.number(), bonds: some }).meta({ maxProperties: 30 }),
          beside: {
            field: 'character',
            card: z.object({
              name,
              codename: name,
              profession: name,
              live: z
                .object({ notes: liveSchema.shape.notes.unwrap(), hp: vital, wp: vital, san: vital, bp: vital, bonds: some })
                .meta({ maxProperties: 30 })
                .nullable(),
            }),
          },
        },
      ],
      {
        log: z.object({
          agentId: z.string().min(1).max(40),
          agentName: name,
          label: z.string().min(1).max(120),
          chance: z.number().min(0).max(100),
          penalty: z.number().min(0).max(200),
          roll: z.number().min(1).max(100),
          outcome: z.enum(['critical success', 'success', 'failure', 'fumble']),
        }),
        readOnly: ['pendingSan'], // a SAN loss held in Discord for a projection choice
      },
    ),
  ).toMatchFileSnapshot('../firestore.rules');
});
