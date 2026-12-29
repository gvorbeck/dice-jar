import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Table } from '../Table';

describe('Table', () => {
  it('renders the classic two-column label/value rows', () => {
    render(<Table columnHeaders={['Journey', 'Time']} rows={[{ label: 'the Crossroads', value: '3-4 hours' }]} />);
    expect(screen.getByText('Journey')).toBeInTheDocument();
    expect(screen.getByText('the Crossroads')).toBeInTheDocument();
    expect(screen.getByText('3-4 hours')).toBeInTheDocument();
  });

  it('renders an N-column header row', () => {
    render(<Table columnHeaders={['1d4', 'Purpose', 'Cost']} rows={[{ id: 'r1', cells: ['1', 'To punish', 'Victory'] }]} />);
    expect(screen.getAllByRole('columnheader')).toHaveLength(3);
    expect(screen.getByText('To punish')).toBeInTheDocument();
  });
});
