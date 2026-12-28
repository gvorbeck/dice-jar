import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import type { Edit } from './undo';
import type { Bound, Result, SectionProps } from './types';

type Limits = { min?: number; max?: number };
/** The limits that the schema gives to each number and text. Read from the schema itself: `toJSONSchema` adds 3 kB to every record page. */
const limitsOf = (schema: z.ZodType): Record<string, Limits> => {
  if (!(schema instanceof z.ZodObject)) return {};
  return Object.fromEntries(
    Object.entries(schema.shape).map(([name, field]) => {
      const type = field instanceof z.ZodOptional || field instanceof z.ZodDefault ? field.unwrap() : field;
      if (type instanceof z.ZodString) return [name, type.maxLength === null ? {} : { max: type.maxLength }];
      if (!(type instanceof z.ZodNumber)) return [name, {}];
      const { minValue: min, maxValue: max } = type;
      return [name, { ...(Number.isFinite(min) && { min }), ...(Number.isFinite(max) && { max }) } as Limits];
    }),
  );
};

/** The record after a change, or null when the schema refuses it. */
const changed = <R>(schema: z.ZodType<R>, record: R, change: (draft: R) => void): R | null => {
  const draft = structuredClone(record);
  change(draft);
  return schema.safeParse(draft).success ? draft : null;
};

/**
 * What a section gets. `edit` saves a change and gets what it did, and `show` gets each result to show and log.
 * `RecordPage` uses it, and an old sheet too while its sections move one by one.
 */
export function useSectionProps<R>(
  schema: z.ZodType<R>,
  record: R,
  edit: (change: (draft: R) => void, did: Edit<R>) => void,
  show: (result: Result<R>) => void,
): SectionProps<R> {
  const [limits] = useState(() => limitsOf(schema));
  const latest = useRef(record); // an Undo or a second press can come from an older render, so the check never uses `record`
  useEffect(() => void (latest.current = record), [record]);
  /** The one door for every change. False: the schema refuses it, and nothing is saved. */
  const up = (change: (draft: R) => void, label?: string) => {
    const next = changed(schema, latest.current, change);
    if (next) {
      const before = latest.current;
      latest.current = next;
      edit(change, { before, after: next, label });
    } else show({ label: 'Nothing changed', detail: 'That is past a limit of the sheet.' });
    return next !== null;
  };
  const act = (result: Result<R>) => {
    if (!result.change || up(result.change, result.label)) show(result);
  };
  const field = <K extends keyof R & string>(name: K) => {
    const value = record[name];
    const onChange = (v: R[K]) => void up((d) => void (d[name] = v));
    return (typeof value === 'boolean' ? { selected: value, onChange } : { ...limits[name], value, onChange }) as Bound<R[K]>;
  };
  return { record, field, act, up: (change) => void up(change) };
}
