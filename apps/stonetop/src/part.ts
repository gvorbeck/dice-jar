import { lazy, type ComponentProps, type ComponentType } from 'react';
import type { SectionProps } from '@dice-jar/app';
import type { Sheet } from './character';

/** The body of a section in its own file. The first page does not wait for it, and it is here when the connection goes. */
export const part = <C extends ComponentType<ComponentProps<C>>>(load: () => Promise<{ default: C }>) => {
  load().catch(() => {}); // `lazy` reports a failed load when the section opens
  return lazy(load);
};

type Body = ComponentType<SectionProps<Sheet>>;
/** The bodies of one tab, which share a file. The names are the exports of the file. */
export const partOf =
  <K extends string>(load: () => Promise<Record<K, Body>>) =>
  (name: K) =>
    part<Body>(() => load().then((m) => ({ default: m[name] })));
