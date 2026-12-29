import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import panels from './panels';

const show = (id: string) => {
  const { Body } = panels.find((p) => p.id === id)!;
  render(
    <MemoryRouter initialEntries={['/g/long-winter']}>
      <Routes>
        <Route path="/g/:gameId" element={<Body record={null} field={(name: never) => name} up={() => {}} act={() => {}} />} />
      </Routes>
    </MemoryRouter>,
  );
};

it('links to the steading and the GM playbook of this game', () => {
  show('steading');
  expect(screen.getByRole('link', { name: 'Open Steading Playbook' })).toHaveAttribute('href', '/g/long-winter/steading');
  show('gm');
  expect(screen.getByRole('link', { name: 'Open GM Playbook' })).toHaveAttribute('href', '/g/long-winter/gm');
});
