import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import Image from './Image';

describe('Image', () => {
  it('shows the initials when there is no picture', () => {
    render(<Image src="" alt="" fallback="MI" />);
    expect(screen.getByText('MI')).toBeInTheDocument();
  });

  it('tries a new picture after a broken one', () => {
    const { rerender } = render(<Image src="bad.png" alt="Mira" fallback="MI" />);
    fireEvent.error(screen.getByRole('img'));
    expect(screen.getByText('MI')).toBeInTheDocument();
    rerender(<Image src="good.png" alt="Mira" fallback="MI" />);
    expect(screen.getByRole('img')).toHaveAttribute('src', 'good.png');
  });
});
