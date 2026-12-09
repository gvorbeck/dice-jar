import { describe, it, expect, vi } from 'vitest';
import { createRef, type MutableRefObject } from 'react';
import { screen, fireEvent } from '@testing-library/react';
import type { ArcanaMajorEntry } from '@/model';
import { MAJOR_ARCANA } from '@/rules/arcana/major';
import { renderWithProviders } from '@/test/renderWithProviders';
import { MajorArcanaPanel } from '../MajorArcanaPanel';

const arcanum = MAJOR_ARCANA[0]!;
const entry: ArcanaMajorEntry = { id: arcanum.id, marksValue: 2, mysteryMovesChecked: {}, consequencesMarked: {} };

const renderPanel = (entries: ArcanaMajorEntry[]) => {
  const saveMajor = vi.fn();
  const ref = createRef() as MutableRefObject<ArcanaMajorEntry[]>;
  ref.current = entries;
  renderWithProviders(
    <MajorArcanaPanel
      arcanaMajor={entries}
      arcanaMajorRef={ref}
      saveMajor={saveMajor}
      customCount={0}
      saveCharacterData={vi.fn()}
      adjustCharacterStats={vi.fn()}
    />,
  );
  return { saveMajor, ref };
};

describe('MajorArcanaPanel remove', () => {
  it('removes with the id, and Undo puts the card back, marks included, without one', () => {
    const { saveMajor, ref } = renderPanel([entry]);

    fireEvent.click(screen.getByRole('button', { name: `Remove ${arcanum.name}` }));
    expect(saveMajor).toHaveBeenLastCalledWith([], arcanum.id);

    ref.current = []; // the real save updates the ref; Undo reads the list as it is after the removal
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(saveMajor).toHaveBeenLastCalledWith([entry]);
  });
});
