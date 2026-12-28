// @vitest-environment jsdom
import { useState } from 'react';
import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { z } from 'zod';
import { useSectionProps } from './useSectionProps';

const schema = z.object({ items: z.array(z.string()).max(2) });
type Pack = z.infer<typeof schema>;
const setup = (items: string[]) => {
  const show = vi.fn();
  const { result } = renderHook(() => {
    const [pack, setPack] = useState<Pack>({ items });
    const edit = (change: (draft: Pack) => void) =>
      setPack((old) => {
        const draft = structuredClone(old);
        change(draft);
        return draft;
      });
    return useSectionProps(schema, pack, edit, show);
  });
  return { result, show };
};
const add = (d: Pack) => void d.items.push('x');

it('puts an item back in a list that was full, from an older render', () => {
  const { result, show } = setup(['a', 'b']);
  const { up } = result.current; // the Undo toast keeps this one
  act(() => up((d) => void d.items.pop()));
  act(() => up((d) => void d.items.push('b')));
  expect(result.current.record.items).toEqual(['a', 'b']);
  expect(show).not.toHaveBeenCalled();
});

it('refuses the change that goes past the limit, also from an older render or in one press', () => {
  const { result, show } = setup(['a']);
  const { up } = result.current;
  act(() => {
    up(add);
    up(add);
  });
  act(() => up(add));
  expect(result.current.record.items).toEqual(['a', 'x']);
  expect(show).toHaveBeenCalledTimes(2);
});

it('gives each control the limits of its field', () => {
  const hero = z.object({
    hp: z.number().int().min(-99).max(9),
    free: z.number(),
    name: z.string().max(40),
    motto: z.string().max(80).default(''),
    wounds: z.number().int().min(0).max(3).optional(),
    list: z.array(z.string()).max(2),
  });
  const record: z.infer<typeof hero> = { hp: 1, free: 1, name: '', motto: '', wounds: 0, list: [] };
  const { result } = renderHook(() => useSectionProps(hero, record, vi.fn(), vi.fn()));
  const limits = (name: keyof typeof record) => {
    const { value: _value, onChange: _onChange, ...rest } = result.current.field(name) as Record<string, unknown>;
    return rest;
  };
  expect(limits('hp')).toEqual({ min: -99, max: 9 });
  expect(limits('free')).toEqual({});
  expect(limits('name')).toEqual({ max: 40 });
  expect(limits('motto')).toEqual({ max: 80 });
  expect(limits('wounds')).toEqual({ min: 0, max: 3 });
  expect(limits('list')).toEqual({});
});
