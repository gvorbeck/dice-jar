import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PLAYBOOKS } from '@/lib/constants';
import AddCharacter from './AddCharacter';

const FOX = PLAYBOOKS.find((p) => p.value === 'fox')!;

it('describes the playbook that the player picks, and starts with it', async () => {
  const onStart = vi.fn();
  render(<AddCharacter starts={[{ value: 'fox', label: 'The Fox' }]} busy={false} error={null} onStart={onStart} onCancel={vi.fn()} />);
  const add = screen.getByRole('button', { name: 'Add Character' });
  expect(add).toBeDisabled();
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Playbook' }), 'The Fox');
  expect(screen.getByText(FOX.description)).toBeInTheDocument();
  await userEvent.click(add);
  expect(onStart).toHaveBeenCalledExactlyOnceWith('fox');
});
