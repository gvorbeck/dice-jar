// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { ErrorNote, Hint, Loading, SubList } from './states';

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
