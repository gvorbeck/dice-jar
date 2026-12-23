import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { RelationshipGraph } from '../RelationshipGraph';
import type { GameSession } from '@/model';

const game: GameSession = {
  id: 'g1',
  name: 'Test',
  createdAt: 0,
  characters: [],
  steading: {
    residents: [
      { id: 'r1', name: 'Alis', relationships: [{ id: 'x', type: 'sister of', targetId: 'r2', targetKind: 'resident' }] },
      { id: 'r2', name: 'Bryn' },
    ],
  },
};

describe('RelationshipGraph', () => {
  // The picture is hidden from screen readers, so the same facts are a list.
  it('lists each relationship in words', () => {
    render(<RelationshipGraph game={game} />);
    expect(within(screen.getByRole('list', { name: 'Relationships' })).getByRole('listitem')).toHaveTextContent('Alis, sister of: Bryn');
  });

  it('leaves the keyboard-and-wheel hint off a phone', () => {
    const spy = vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true, addEventListener() {}, removeEventListener() {} } as never);
    render(<RelationshipGraph game={game} focusId="r1" />);
    expect(screen.queryByText(/scroll to zoom/)).not.toBeInTheDocument();
    spy.mockRestore();
  });

  it('lets the wheel scroll the page, and zooms only with Ctrl or Command', () => {
    // jsdom has no SVG geometry.
    Object.assign(SVGElement.prototype, { getScreenCTM: () => null });
    render(<RelationshipGraph game={game} />);
    const map = screen.getByRole('img', { name: /Relationship map/ });
    expect(fireEvent.wheel(map, { deltaY: 100 })).toBe(true);
    expect(fireEvent.wheel(map, { deltaY: 100, ctrlKey: true })).toBe(false);
    expect(fireEvent.wheel(map, { deltaY: 100, metaKey: true })).toBe(false);
  });
});
