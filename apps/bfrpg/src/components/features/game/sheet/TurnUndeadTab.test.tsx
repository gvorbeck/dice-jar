import '@/utils'; // first: validation/rules and utils import each other, and this order is the one that loads
import '@/components';
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { TurnUndeadTab } from './TurnUndeadTab';

vi.mock('@/hooks', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  usePlayerCharacters: () => {
    throw new Error('broken');
  },
}));

it('says inside the tab, and aloud, that the tab failed', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  render(<TurnUndeadTab game={{ id: 'g', name: 'G' }} />);
  expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
  expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
  vi.restoreAllMocks();
});
