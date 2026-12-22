import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import SectionHeader from './SectionHeader';

// A screen reader user finds a section by its heading.
it('makes its title a heading, without the dot beside it', () => {
  render(<SectionHeader title="Hit Points" />);
  expect(screen.getByRole('heading', { level: 2, name: 'Hit Points' })).toBeInTheDocument();
});

it('keeps a tooltip or a button out of the heading', () => {
  render(<SectionHeader title="Equipment" tools={<button>Add</button>} />);
  expect(screen.getByRole('heading', { name: 'Equipment' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument();
});

it('takes the level of a section inside another', () => {
  render(<SectionHeader title="Spell Slots per Day" level={3} />);
  expect(screen.getByRole('heading', { level: 3, name: 'Spell Slots per Day' })).toBeInTheDocument();
});
