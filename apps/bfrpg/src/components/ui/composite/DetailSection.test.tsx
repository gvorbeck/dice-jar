import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import DetailSection from './DetailSection';

// HTML allows only text-level elements inside a heading.
it('puts no block element inside its heading', () => {
  render(
    <DetailSection icon="i" title="Lifespan">
      x
    </DetailSection>,
  );
  expect(screen.getByRole('heading', { name: /Lifespan/ }).querySelector('div')).toBeNull();
});
