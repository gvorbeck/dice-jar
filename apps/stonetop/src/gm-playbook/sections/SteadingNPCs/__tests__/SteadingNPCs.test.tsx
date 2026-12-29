import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { addToastSpy, toastModuleMock } from '@/test/toastMock';

// useOptimisticField (via SteadingNPCs) pulls useToast from @/components/app.
// Mock the barrel so no ToastProvider is needed (its auto-dismiss timer would
// otherwise risk hanging teardown).
vi.mock('@dice-jar/browser/toast', () => toastModuleMock());

import { SteadingNPCs } from '../SteadingNPCs';
import type { GameSession, SteadingNPC, SteadingData } from '@/model';

type SaveFn = (patch: Partial<SteadingData>) => Promise<void>;

const game: GameSession = {
  id: 'g1',
  name: 'Test Game',
  createdAt: 0,
  characters: [],
};

const npc = (id: string, overrides: Partial<SteadingNPC> = {}): SteadingNPC => ({
  id,
  name: `NPC ${id}`,
  ...overrides,
});

// Pull the residents array out of the latest patch the section writes to Firestore.
const residentsFrom = (spy: ReturnType<typeof vi.fn<SaveFn>>): SteadingNPC[] => {
  const calls = spy.mock.calls;
  return calls[calls.length - 1]![0]!.residents ?? [];
};

let onSave: ReturnType<typeof vi.fn<SaveFn>>;
beforeEach(() => {
  onSave = vi.fn<SaveFn>().mockResolvedValue(undefined);
});

const renderSection = (npcs: SteadingNPC[]) => render(<SteadingNPCs section="residents" npcs={npcs} onSave={onSave} game={game} />);

describe('SteadingNPCs mutations', () => {
  it('adds a new NPC via the modal and persists it to the residents array', async () => {
    renderSection([]);

    await userEvent.click(screen.getByRole('button', { name: /add npc/i }));
    await userEvent.type(screen.getByRole('textbox', { name: /^name/i }), 'Mara');
    await userEvent.click(screen.getByRole('button', { name: /save npc/i }));

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    const residents = residentsFrom(onSave);
    expect(residents).toHaveLength(1);
    expect(residents[0]!.name).toBe('Mara');
    expect(residents[0]!.id).toBeTruthy();
  });

  it('does not save an NPC with a blank name', async () => {
    renderSection([]);
    await userEvent.click(screen.getByRole('button', { name: /add npc/i }));
    // Save is disabled until a name is entered.
    expect(screen.getByRole('button', { name: /save npc/i })).toBeDisabled();
    expect(onSave).not.toHaveBeenCalled();
  });

  // A save sends only what this tab changed, so a removal is the explicit sentinel and no other NPC rides along.
  it('removes only the targeted NPC, by id, and sends no other NPC', async () => {
    renderSection([npc('a', { name: 'Alda' }), npc('b', { name: 'Bram' })]);

    await userEvent.click(screen.getByRole('button', { name: /remove Alda/i }));

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    const patch = onSave.mock.calls.at(-1)![0]!;
    expect(patch.removedResidentIds).toEqual(['a']);
    expect(patch.residents).toEqual([]);
  });

  it('offers Undo after a removal, and Undo saves the NPC back without the removed id', async () => {
    addToastSpy.mockClear();
    const alda = npc('a', { name: 'Alda' });
    renderSection([alda, npc('b', { name: 'Bram' })]);

    await userEvent.click(screen.getByRole('button', { name: /remove Alda/i }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(addToastSpy).toHaveBeenLastCalledWith('Removed Alda', 'info', true, expect.objectContaining({ label: 'Undo' }));

    await act(async () => {
      addToastSpy.mock.lastCall![3].onPress();
    });
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(2));
    const patch = onSave.mock.calls.at(-1)![0]!;
    expect(patch.residents).toEqual([alda]);
    expect(patch.removedResidentIds).toBeUndefined();
  });

  // The add's snapshot can arrive while the removal is saving; it is held back, then shows the NPC again.
  it('Undo after a late snapshot shows the NPC once and still saves it back', async () => {
    addToastSpy.mockClear();
    const { rerender } = renderSection([]);
    await userEvent.click(screen.getByRole('button', { name: /add npc/i }));
    await userEvent.type(screen.getByRole('textbox', { name: /^name/i }), 'Alda');
    await userEvent.click(screen.getByRole('button', { name: /save npc/i }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const alda = residentsFrom(onSave)[0]!;

    let finishRemoval = () => {};
    onSave.mockImplementationOnce(() => new Promise<void>((resolve) => (finishRemoval = resolve)));
    await userEvent.click(screen.getByRole('button', { name: /remove Alda/i }));
    rerender(<SteadingNPCs section="residents" npcs={[alda]} onSave={onSave} game={game} />);
    await act(async () => finishRemoval());
    await waitFor(() => expect(screen.getByRole('button', { name: /remove Alda/i })).toBeInTheDocument());

    await act(async () => {
      addToastSpy.mock.lastCall![3].onPress();
    });
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(3));
    expect(onSave.mock.calls.at(-1)![0]!.residents).toEqual([alda]);
    expect(screen.getAllByRole('button', { name: /remove Alda/i })).toHaveLength(1);
  });

  it('toggles an NPC dead, writing the dead flag without dropping the NPC', async () => {
    renderSection([npc('a', { name: 'Alda' })]);

    await userEvent.click(screen.getByRole('button', { name: /mark Alda as dead/i }));

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    const residents = residentsFrom(onSave);
    expect(residents).toHaveLength(1);
    expect(residents[0]!.dead).toBe(true);
  });

  it('edits an existing NPC in place, keeping its id', async () => {
    renderSection([npc('a', { name: 'Alda' })]);

    await userEvent.click(screen.getByRole('button', { name: /edit Alda/i }));
    const dialog = screen.getByRole('dialog');
    const nameInput = within(dialog).getByRole('textbox', { name: /^name/i });
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, 'Aldara');
    await userEvent.click(within(dialog).getByRole('button', { name: /save npc/i }));

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    const residents = residentsFrom(onSave);
    expect(residents).toHaveLength(1);
    expect(residents[0]!.id).toBe('a');
    expect(residents[0]!.name).toBe('Aldara');
  });
  it('saves tags and a place link with a new NPC', async () => {
    renderSection([]);

    await userEvent.click(screen.getByRole('button', { name: /add npc/i }));
    await userEvent.type(screen.getByRole('textbox', { name: /^name/i }), 'Mara');
    await userEvent.type(screen.getByRole('combobox', { name: /tags/i }), 'quest giver{Enter}');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: /^place/i }), 'The Granary');
    await userEvent.click(screen.getByRole('button', { name: /save npc/i }));

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(residentsFrom(onSave)[0]).toMatchObject({ name: 'Mara', tags: ['quest giver'], placeId: 'place-the-granary' });
  });

  it('shows the tags and the place of an NPC in its row', () => {
    renderSection([npc('a', { name: 'Alda', tags: ['quest giver'], placeId: 'place-the-granary' })]);

    expect(screen.getByText('quest giver')).toBeInTheDocument();
    expect(screen.getByText('The Granary')).toBeInTheDocument();
  });

  it('shows no place for a link to a place that is gone', () => {
    renderSection([npc('a', { name: 'Alda', placeId: 'place-removed' })]);

    expect(screen.queryByText('place-removed')).not.toBeInTheDocument();
  });

  it('clears the place link when the GM picks no place', async () => {
    renderSection([npc('a', { name: 'Alda', placeId: 'place-the-granary' })]);

    await userEvent.click(screen.getByRole('button', { name: /edit Alda/i }));
    const dialog = screen.getByRole('dialog');
    await userEvent.selectOptions(within(dialog).getByRole('combobox', { name: /^place/i }), 'No place');
    await userEvent.click(within(dialog).getByRole('button', { name: /save npc/i }));

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(residentsFrom(onSave)[0]!.placeId).toBeFalsy();
  });

  it('offers the places saved on the steading', async () => {
    render(
      <SteadingNPCs
        section="residents"
        npcs={[]}
        onSave={onSave}
        game={{ ...game, steading: { places: [{ id: 'p1', name: 'Old Mill' }] } }}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: /add npc/i }));

    expect(within(screen.getByRole('combobox', { name: /^place/i })).getByRole('option', { name: 'Old Mill' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'The Granary' })).not.toBeInTheDocument();
  });
  it('drops the link to a removed place when the NPC is saved', async () => {
    renderSection([npc('a', { name: 'Alda', placeId: 'place-removed' })]);

    await userEvent.click(screen.getByRole('button', { name: /edit Alda/i }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('combobox', { name: /^place/i })).toHaveValue('none');
    await userEvent.click(within(dialog).getByRole('button', { name: /save npc/i }));

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(residentsFrom(onSave)[0]!.placeId).toBeFalsy();
  });
});

describe('the NPC window', () => {
  it('stays open on Escape while it holds edits, and Cancel closes it', async () => {
    const user = userEvent.setup();
    render(<SteadingNPCs section="residents" npcs={[]} onSave={vi.fn<SaveFn>(async () => {})} game={game} />);
    await user.click(screen.getByRole('button', { name: 'Add NPC' }));
    await user.type(screen.getByLabelText('Name *'), 'Ada');
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('Escape on the tag list of the NPC window', () => {
  it('closes the list and keeps the window', async () => {
    const user = userEvent.setup();
    render(<SteadingNPCs section="residents" npcs={[]} onSave={vi.fn<SaveFn>(async () => {})} game={game} />);
    await user.click(screen.getByRole('button', { name: 'Add NPC' }));
    const tags = screen.getAllByRole('combobox', { name: /trait|tag/i })[0]!;
    await user.click(tags);
    expect(tags).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(tags).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('Escape with a typed tag and no list', () => {
  it('drops the text and keeps the window', async () => {
    const user = userEvent.setup();
    render(<SteadingNPCs section="residents" npcs={[]} onSave={vi.fn<SaveFn>(async () => {})} game={game} />);
    await user.click(screen.getByRole('button', { name: 'Add NPC' }));
    const tags = screen.getAllByRole('combobox', { name: /trait|tag/i })[1]!;
    await user.type(tags, 'sly');
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(tags).toHaveValue('');
  });
});
