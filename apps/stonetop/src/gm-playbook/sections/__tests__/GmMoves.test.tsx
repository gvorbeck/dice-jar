import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GmMoves } from '../GmMoves';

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
});
