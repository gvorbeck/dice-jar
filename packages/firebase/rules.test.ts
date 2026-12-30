import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { firestoreRules, type RecordRules } from './rules';

const line = z.string().max(10);
const rulesOf = (shape: z.ZodRawShape, over: Partial<RecordRules> = {}) =>
  firestoreRules([{ collection: 'heroes', field: 'hero', schema: z.object(shape), card: z.object({ name: line }), ...over }]);
/** The checks of the validator, without its first two lines: a map, and its keys. */
const checks = (shape: z.ZodRawShape) =>
  /function validHero\(c\) \{\n +return ([\s\S]*?);\n/
    .exec(rulesOf(shape))![1]!
    .split(/\n +&& /)
    .slice(2);

describe('firestoreRules', () => {
  it('checks each type with its limits', () => {
    expect(
      checks({
        version: z.literal(1),
        done: z.boolean(),
        name: line,
        id: z.string().min(1).max(40),
        hp: z.number().int().min(-99).max(999),
        kind: z.enum(['', "thief's"]),
        items: z.array(z.object({ name: line })).max(60),
        stats: z.object({ str: z.number().int().min(0).max(6) }),
      }),
    ).toEqual([
      'c.version == 1',
      'c.done is bool',
      'c.name is string && c.name.size() <= 10',
      'c.id is string && c.id.size() >= 1 && c.id.size() <= 40',
      'c.hp is int && c.hp >= -99 && c.hp <= 999',
      "c.kind in ['', 'thief\\'s']",
      'c.items is list && c.items.size() <= 60',
      'c.stats is map',
      "c.stats.keys().hasOnly(['str'])",
      'c.stats.str is int && c.stats.str >= 0 && c.stats.str <= 6',
    ]);
  });

  it('checks an optional field only when it is there', () => {
    expect(checks({ note: line.optional() })).toEqual(["(!('note' in c) || (c.note is string && c.note.size() <= 10))"]);
  });

  it('allows only the keys of the schema, or any keys up to a number', () => {
    expect(rulesOf({ name: line })).toContain("c.keys().hasOnly(['name'])");
    const loose = rulesOf({ name: line }, { maxKeys: 30 });
    expect(loose).toContain('c.keys().size() <= 30');
    expect(loose).not.toContain("c.keys().hasOnly(['name'])");
  });

  it('checks the summary fields beside the record', () => {
    const rules = rulesOf({ hp: z.boolean() });
    expect(rules).toContain("request.resource.data.keys().hasOnly(['name', 'hero', 'createdAt', 'updatedAt'])");
    expect(rules).toContain('&& request.resource.data.name is string && request.resource.data.name.size() <= 10');
    expect(rules).toContain('&& validHero(request.resource.data.hero)');
  });

  // Without a message, the rules would be weaker than the schema.
  it.each([
    ['a text without a limit', z.string(), 'has no maxLength'],
    ['a list without a limit', z.array(line), 'has no maxItems'],
    ['a number without limits', z.number().int(), 'has no minimum'],
    ['a number that is not whole', z.number().min(0).max(1), 'cannot check'],
    ['a pattern', line.regex(/a/), 'has pattern, which the rules cannot check'],
    ['a refinement', line.refine((v) => v !== 'x'), 'has a refine'],
    ['a union', z.union([line, z.boolean()]), 'cannot check'],
    ['a value that can be null', line.nullable(), 'cannot check'],
    ['a map with any keys', z.record(z.string(), line), 'has propertyNames, which the rules cannot check'],
  ])('stops at %s', (_, type, message) => {
    expect(() => rulesOf({ field: type })).toThrow(message);
  });
});
