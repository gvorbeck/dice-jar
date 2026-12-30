import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import * as Book from './GmBook';

const { FlowOfPlay, GmMoves, Monsters, Names, ThreatGuide } = Book;

it('leaves no mark of a page to read', () => {
  for (const Page of Object.values(Book)) {
    const { container, unmount } = render(<Page />);
    expect(container.textContent).not.toMatch(/undefined|[{}|#]|\*\*|:::|:\w+: /);
    unmount();
  }
});

// Stonetop (Book 1), pp. 178-188: the 13 basic GM moves, each with a definition and an example.
describe('GmMoves', () => {
  it('lists the 13 basic moves as closed buttons', () => {
    render(<GmMoves />);
    const names = [
      'Announce trouble (future or offscreen)',
      'Reveal an unwelcome truth',
      'Ask a provocative question',
      'Put someone in a spot',
      'Use up their resources',
      'Turn their move back on them',
      'Demonstrate a downside',
      'Hurt someone',
      'Separate them',
      'Capture someone',
      'Offer an opportunity (with or without a cost)',
      'Tell them the consequences/requirements',
      'Advance towards impending doom',
    ];
    for (const name of names) {
      expect(screen.getByRole('button', { name }).getAttribute('aria-expanded')).toBe('false');
    }
  });

  it('shows the definition and an example when a move opens', async () => {
    render(<GmMoves />);
    await userEvent.click(screen.getByRole('button', { name: 'Hurt someone' }));
    expect(screen.getByText(/Inflict a specific, problematic injury/)).toBeTruthy();
    expect(screen.getByText(/He stabs you in the thigh/)).toBeTruthy();
    expect(screen.getByText('Stonetop, p. 184')).toBeTruthy();
  });

  // Stonetop (Book 1), pp. 317-321 (exploration moves) and pp. 502-507 (homefront moves).
  it('shows excerpts for the exploration and homefront moves', async () => {
    render(<GmMoves />);
    await userEvent.click(screen.getByRole('button', { name: 'Bar the way' }));
    expect(screen.getByText(/They encounter an obstacle, or hit a dead end/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Play them against each other' }));
    expect(screen.getByText(/Set up a triangle between two PCs and an NPC/)).toBeTruthy();
    expect(screen.getByText('Stonetop, p. 507')).toBeTruthy();
  });
});

// Stonetop (Book 1), p. 399: the size row reads "Like a human child (small)", not a shield.
describe('Monsters', () => {
  it('lists the small size as a human child', () => {
    render(<Monsters />);
    expect(screen.getByText('Like a human child (small)')).toBeTruthy();
  });
});

it('puts the names and the moves of the app in the pages that need them', () => {
  render(<Names />);
  expect(screen.getByText(/Aderyn|Afon|Arthog/)).toBeTruthy();
  render(<ThreatGuide />);
  expect(screen.getAllByRole('heading', { level: 4 }).length).toBeGreaterThan(5);
});

it('goes from one step of play to the next', () => {
  render(<FlowOfPlay />);
  for (const link of screen.getAllByRole('link')) expect(document.querySelector(link.getAttribute('href')!)).toBeTruthy();
});
