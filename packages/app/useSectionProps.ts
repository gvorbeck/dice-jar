import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import type { Bound, Result, SectionProps } from './types';

type Limits = { min?: number; max?: number };
/** The limits that the schema gives to each field. A field without limits has none here. */
const limitsOf = (schema: z.ZodType): Record<string, Limits> =>
  Object.fromEntries(
    Object.entries(z.toJSONSchema(schema, { unrepresentable: 'any' }).properties ?? {}).map(([name, p]) => {
      if (typeof p === 'boolean') return [name, {}];
      const max = p.maximum ?? p.maxLength;
      return [name, { ...(p.minimum !== undefined && { min: p.minimum }), ...(max !== undefined && { max }) }];
    }),
  );

/** The record after a change, or null when the schema refuses it. */
const changed = <R>(schema: z.ZodType<R>, record: R, change: (draft: R) => void): R | null => {
  const draft = structuredClone(record);
  change(draft);
  return schema.safeParse(draft).success ? draft : null;
};

/**
 * What a section gets. `edit` saves a change, and `show` gets each result to show and log.
 * `RecordPage` uses it, and an old sheet too while its sections move one by one.
 */
export function useSectionProps<R>(
  schema: z.ZodType<R>,
  record: R,
  edit: (change: (draft: R) => void) => void,
  show: (result: Result<R>) => void,
): SectionProps<R> {
  const [limits] = useState(() => limitsOf(schema));
  const latest = useRef(record); // an Undo or a second press can come from an older render, so the check never uses `record`
  useEffect(() => void (latest.current = record), [record]);
  /** The one door for every change. False: the schema refuses it, and nothing is saved. */
  const up = (change: (draft: R) => void) => {
    const next = changed(schema, latest.current, change);
    if (next) {
      latest.current = next;
      edit(change);
    } else show({ label: 'Nothing changed', detail: 'That is past a limit of the sheet.' });
    return next !== null;
  };
  const act = (result: Result<R>) => {
    if (!result.change || up(result.change)) show(result);
  };
  const field = <K extends keyof R & string>(name: K) => {
    const value = record[name];
    const onChange = (v: R[K]) => void up((d) => void (d[name] = v));
    return (typeof value === 'boolean' ? { selected: value, onChange } : { ...limits[name], value, onChange }) as Bound<R[K]>;
  };
  return { record, field, act, up: (change) => void up(change) };
}
