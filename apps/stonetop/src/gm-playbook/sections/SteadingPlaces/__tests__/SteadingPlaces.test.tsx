import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toastModuleMock } from '@/test/toastMock';

vi.mock('@dice-jar/browser/toast', () => toastModuleMock());

import { SteadingPlaces } from '../SteadingPlaces';
import type { SteadingData, SteadingPlace } from '@/model';

type SaveFn = (patch: Partial<SteadingData>) => Promise<void>;

let onSave: ReturnType<typeof vi.fn<SaveFn>>;
beforeEach(() => {
  onSave = vi.fn<SaveFn>().mockResolvedValue(undefined);
});

const place = (id: string, overrides: Partial<SteadingPlace> = {}): SteadingPlace => ({ id, name: `Place ${id}`, ...overrides });

const lastPatch = () => onSave.mock.calls.at(-1)![0]!;

describe('SteadingPlaces', () => {
  it('shows the name, tags and notes of each place', () => {
    render(
      <SteadingPlaces
        places={[place('a', { name: 'Old Mill', tags: ['ruin', 'haunted'], notes: 'The wheel still turns.' })]}
        stored
        onSave={onSave}
      />,
    );

    expect(screen.getByText('Old Mill')).toBeInTheDocument();
    expect(screen.getByText('ruin')).toBeInTheDocument();
    expect(screen.getByText('haunted')).toBeInTheDocument();
    expect(screen.getByText('The wheel still turns.')).toBeInTheDocument();
  });

  it('adds a place with a name, a tag and notes', async () => {
    render(<SteadingPlaces places={[place('a')]} stored onSave={onSave} />);

    await userEvent.click(screen.getByRole('button', { name: /add place/i }));
    await userEvent.type(screen.getByRole('textbox', { name: /^name/i }), 'Old Mill');
    await userEvent.type(screen.getByRole('combobox', { name: /tags/i }), 'ruin{Enter}');
    await userEvent.type(screen.getByRole('textbox', { name: /notes/i }), 'The wheel still turns.');
    await userEvent.click(screen.getByRole('button', { name: /save place/i }));

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    // Only the new place is sent: the other places belong to whoever edits them.
    expect(lastPatch().places).toEqual([{ id: expect.any(String), name: 'Old Mill', tags: ['ruin'], notes: 'The wheel still turns.' }]);
  });

  it('does not save a place with a blank name', async () => {
    render(<SteadingPlaces places={[]} stored onSave={onSave} />);
    await userEvent.click(screen.getByRole('button', { name: /add place/i }));
    expect(screen.getByRole('button', { name: /save place/i })).toBeDisabled();
  });

  it('edits a place and sends only that place', async () => {
    render(<SteadingPlaces places={[place('a', { name: 'Mill' }), place('b', { name: 'Granary' })]} stored onSave={onSave} />);

    await userEvent.click(screen.getByRole('button', { name: /edit mill/i }));
    const name = screen.getByRole('textbox', { name: /^name/i });
    await userEvent.clear(name);
    await userEvent.type(name, 'Old Mill');
    await userEvent.click(screen.getByRole('button', { name: /save place/i }));

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(lastPatch().places).toEqual([{ id: 'a', name: 'Old Mill', tags: [], notes: '' }]);
  });

  it('removes a place by id and sends no other place', async () => {
    render(<SteadingPlaces places={[place('a', { name: 'Mill' }), place('b', { name: 'Granary' })]} stored onSave={onSave} />);

    await userEvent.click(screen.getByRole('button', { name: /remove mill/i }));

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(lastPatch().removedPlaceIds).toEqual(['a']);
    expect(lastPatch().places).toEqual([]);
  });

  it('sends every place on the first save, so the built-in places stay once the list is stored', async () => {
    render(<SteadingPlaces places={[place('a', { name: 'Mill' }), place('b', { name: 'Granary' })]} stored={false} onSave={onSave} />);

    await userEvent.click(screen.getByRole('button', { name: /edit mill/i }));
    await userEvent.type(screen.getByRole('textbox', { name: /notes/i }), 'Grinds wheat.');
    await userEvent.click(screen.getByRole('button', { name: /save place/i }));

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(lastPatch().places).toEqual([
      { id: 'a', name: 'Mill', tags: [], notes: 'Grinds wheat.' },
      { id: 'b', name: 'Granary' },
    ]);
  });
});
