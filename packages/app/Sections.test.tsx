// @vitest-environment jsdom
import { useState } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { Field } from '@dice-jar/browser';
import { Sections } from './Sections';
import type { Section, SectionProps } from './types';
import { useSectionProps } from './useSectionProps';

interface Hero {
  name: string;
}
let drawn: string[] = [];
const body = (id: string) =>
  function Body({ record, field }: SectionProps<Hero>) {
    drawn.push(`${id} ${record.name}`);
    return <Field {...field('name')} label={id} />;
  };
const SECTIONS: Section<Hero>[] = [
  { id: 'open', title: 'Open', Body: body('open') },
  { id: 'closed', title: 'Closed', Body: body('closed') },
];
function Page() {
  const [record, setRecord] = useState<Hero>({ name: '' });
  const props = useSectionProps(
    z.object({ name: z.string() }),
    record,
    (change) => setRecord((r) => (change((r = { ...r })), r)),
    () => {},
  );
  // The closed section comes first in the page, so only its turn puts it last.
  return <Sections label="Sections" sections={[SECTIONS[1]!, SECTIONS[0]!]} props={props} />;
}
const show = (hash = '#open') =>
  render(
    <MemoryRouter initialEntries={[`/${hash}`]}>
      <Page />
    </MemoryRouter>,
  );
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  drawn = [];
});

it('draws the open section first after a key, and then the others', async () => {
  show();
  const box = screen.getByRole('textbox', { name: 'open' });
  await userEvent.click(box);
  drawn = [];
  await userEvent.type(box, 'a');
  expect(drawn.indexOf('open a')).toBeGreaterThan(-1);
  expect(drawn.indexOf('closed a')).toBeGreaterThan(drawn.indexOf('open a'));
  expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'closed' }).value).toBe('a');
});

it('does not let a section wait that the player types in, also when the stylesheet shows every section', async () => {
  show();
  const box = screen.getByRole<HTMLInputElement>('textbox', { name: 'closed' });
  await userEvent.click(box);
  drawn = [];
  await userEvent.type(box, 'a');
  expect(drawn[0]).toBe('closed a');
});

it('does not let a section wait that the stylesheet shows beside the open one', async () => {
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{}] as never);
  show();
  const box = screen.getByRole('textbox', { name: 'open' });
  await userEvent.click(box);
  drawn = [];
  await userEvent.type(box, 'a');
  expect(drawn[0]).toBe('closed a');
});

it('opens the section before the "&" of the address: what comes after it is open in the section', () => {
  show('#open&back');
  expect(screen.getByRole('button', { name: /Open/ }).getAttribute('aria-current')).toBe('step');
});
