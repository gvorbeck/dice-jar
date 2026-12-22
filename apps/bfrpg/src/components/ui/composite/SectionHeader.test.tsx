import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import SectionHeader from './SectionHeader';

// A screen reader user finds a section by its heading.
it('makes its title a heading, without the dot beside it', () => {
  render(<SectionHeader title="Hit Points" />);
  expect(screen.getByRole('heading', { level: 2, name: 'Hit Points' })).toBeInTheDocument();
});
