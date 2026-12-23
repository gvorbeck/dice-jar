import '@/utils'; // first: validation/rules and utils import each other, and this order is the one that loads
import '@/components';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { createMockCharacter } from '@/test/helpers';
import type { Game } from '@/types';
import GameHero from '@/components/features/game/sheet/Hero';
import Hero from './Hero';

const character = createMockCharacter({ name: 'Mira' });
const game = { id: 'g', name: 'The Keep' } as Game;

describe.each([
  ['character', 'Mira', () => <Hero character={character} editable onCharacterChange={vi.fn()} />],
  ['game', 'The Keep', () => <GameHero game={game} editable onGameChange={vi.fn()} />],
])('the %s name', (kind, name, hero) => {
  const field = () => screen.queryByRole('textbox', { name: `Edit ${kind} name` });
  const open = () => fireEvent.click(screen.getByRole('button', { name }));

  it('is a heading with the name, holding a button that says it edits', () => {
    render(hero());
    expect(screen.getByRole('heading', { level: 1, name })).toBeInTheDocument();
    expect(screen.getByRole('button', { name })).toHaveAccessibleDescription(`Edit ${kind} name`);
  });

  it.each(['Enter', 'Escape'])('gives focus back after %s', (key) => {
    render(hero());
    open();
    fireEvent.keyDown(field()!, { key });
    expect(screen.getByRole('button', { name })).toHaveFocus();
  });

  it('stays open when Enter only ends an input method composition', () => {
    render(hero());
    open();
    fireEvent.keyDown(field()!, { key: 'Enter', isComposing: true });
    expect(field()).toBeInTheDocument();
  });
});
