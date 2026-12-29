import { lazy, type ComponentProps, type ComponentType } from 'react';

/** The body of a section in its own file. The first page does not wait for it, and it is here when the connection goes. */
export const part = <C extends ComponentType<ComponentProps<C>>>(load: () => Promise<{ default: C }>) => {
  load().catch(() => {}); // `lazy` reports a failed load when the section opens
  return lazy(load);
};
