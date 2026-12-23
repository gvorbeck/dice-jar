import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import InfoCardHeader from './InfoCardHeader';

// A card title sits under headings of every depth, so as a heading it skips or repeats a level.
it('shows its title as a label, not as a heading', () => {
  render(<InfoCardHeader icon="i" title="Gold Information" />);
  expect(screen.getByText('Gold Information')).toBeInTheDocument();
  expect(screen.queryByRole('heading')).not.toBeInTheDocument();
});
