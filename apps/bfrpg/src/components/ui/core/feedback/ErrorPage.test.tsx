import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import { ErrorPage } from './ErrorPage';

it('gives the error page its main heading', () => {
  render(
    <MemoryRouter>
      <ErrorPage title="Broken" message="It broke." />
    </MemoryRouter>,
  );
  expect(screen.getByRole('heading', { level: 1, name: 'Broken' })).toBeInTheDocument();
});
