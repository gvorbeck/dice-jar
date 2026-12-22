import '@/utils'; // first: validation/rules and utils import each other, and this order is the one that loads
import '@/components';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { store, ToastProvider } from '@dice-jar/browser';
import { STORAGE_KEYS } from '@/constants';
import { createMockCharacter } from '@/test/helpers';
import { ClassStep } from './ClassStep';

const show = (characterClass: string) =>
  render(
    <ToastProvider Entry={() => null}>
      <ClassStep
        character={createMockCharacter({ race: 'human', class: characterClass })}
        onCharacterChange={vi.fn()}
        includeSupplementalClass={false}
        onIncludeSupplementalClassChange={vi.fn()}
        useCombinationClass={false}
        onUseCombinationClassChange={vi.fn()}
      />
    </ToastProvider>,
  );

// The toggle is remembered in the browser; it belongs to a custom class only, or a second cantrip picker shows.
describe('the cantrip picker', () => {
  afterEach(() => localStorage.clear());
  // The spell list loads after the first render, so a test must not end before it is there.
  const loaded = () => screen.findAllByText(/Charm Person/);
  const pickers = () => screen.queryAllByRole('heading', { name: 'Starting Cantrips' });

  it('shows once for a built-in class when the custom toggle was left on', async () => {
    store.set(STORAGE_KEYS.CUSTOM_CLASS_MAGIC_TOGGLE, '1');
    show('magic-user');
    await screen.findByText('Starting Spell');
    await loaded();
    expect(pickers()).toHaveLength(1);
  });

  it('leaves the custom spell list to a custom class', async () => {
    store.set(STORAGE_KEYS.CUSTOM_CLASS_MAGIC_TOGGLE, '1');
    show('Warden');
    expect(await screen.findByText('Custom Class Spells')).toBeInTheDocument();
    await loaded();
  });
});
