// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { SubList } from './SubList';

afterEach(cleanup);

it('shows a sub-list error, a placeholder, an empty note, or the list', () => {
  const kids = (d: number[]) => (
    <ul>
      {d.map((n) => (
        <li key={n}>{n}</li>
      ))}
    </ul>
  );
  const list = (sub: { data?: number[]; error?: Error }) =>
    render(
      <SubList sub={sub} error="Bad" empty="None">
        {kids}
      </SubList>,
    ).container;
  expect(list({ error: new Error('x') }).querySelector('.sub-list__error')?.textContent).toBe('Bad');
  expect(list({}).textContent).toBe('Loading…');
  expect(list({ data: [] }).querySelector('.sub-list__empty')?.textContent).toBe('None');
  expect(list({ data: [1, 2] }).querySelectorAll('li')).toHaveLength(2);
});
