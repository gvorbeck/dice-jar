// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { EmptyState, ErrorNote, Hint, Loading, SubList } from './states';

afterEach(cleanup);

it('announces an error as a paragraph, or as a span when inline', () => {
  const { rerender } = render(<ErrorNote>Bad</ErrorNote>);
  expect(screen.getByRole('alert').tagName).toBe('P');
  expect(screen.getByRole('alert').className).toBe('error-note');
  rerender(<ErrorNote inline>Bad</ErrorNote>);
  expect(screen.getByRole('alert').tagName).toBe('SPAN');
});

it('renders no error note without a message', () => {
  const { container } = render(<ErrorNote>{''}</ErrorNote>);
  expect(container.innerHTML).toBe('');
});

it('says what is loading and takes a class', () => {
  const { rerender } = render(<Loading />);
  expect(screen.getByRole('status').textContent).toBe('Loading…');
  rerender(<Loading what="game" className="boot" />);
  expect(screen.getByRole('status').textContent).toBe('Loading game…');
  expect(screen.getByRole('status').className).toBe('loading boot');
});

it('draws placeholder lines of the given widths under the loading text', () => {
  const { container } = render(<Loading what="agent" lines={[3, 5]} />);
  expect(screen.getByRole('status').textContent).toContain('Loading agent…');
  const lines = container.querySelectorAll('.loading__lines .loading__line');
  expect([...lines].map((l) => l.textContent)).toEqual(['xxx', 'xxxxx']);
  expect(container.querySelector('.loading__lines')?.getAttribute('aria-hidden')).toBe('true');
});

it('wraps a hint in a small element and takes a class', () => {
  const { container } = render(<Hint className="noprint">Tip</Hint>);
  expect(container.innerHTML).toBe('<p class="hint noprint"><small>Tip</small></p>');
});

it('announces a live hint', () => {
  render(<Hint live>2 points left</Hint>);
  expect(screen.getByRole('status').textContent).toBe('2 points left');
});

it('does not announce a quiet placeholder', () => {
  const { container } = render(<Loading quiet />);
  expect(container.querySelector('[role]')).toBeNull();
  expect(container.textContent).toBe('Loading…');
});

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

it('shows an empty state with its icon, title, message and action in order', () => {
  const { container } = render(
    <EmptyState className="scrolls" role="status" icon={<i />} title={<h2>None</h2>} action={<button type="button">Make</button>}>
      <p>Nothing here.</p>
    </EmptyState>,
  );
  const root = screen.getByRole('status');
  expect(root.className).toBe('empty-state scrolls');
  expect([...root.children].map((c) => c.className || c.tagName)).toEqual([
    'empty-state__icon',
    'empty-state__title',
    'P',
    'empty-state__action',
  ]);
  expect(container.querySelector('.empty-state__action button')?.textContent).toBe('Make');
});

it('draws only the empty-state parts it is given, with no role unless asked', () => {
  const { container } = render(<EmptyState>Nothing yet.</EmptyState>);
  const root = container.firstElementChild!;
  expect(root.className).toBe('empty-state');
  expect(root.hasAttribute('role')).toBe(false);
  expect(root.children.length).toBe(0);
  expect(root.textContent).toBe('Nothing yet.');
});
