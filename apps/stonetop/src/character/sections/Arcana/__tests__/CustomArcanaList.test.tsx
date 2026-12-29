import type { ComponentProps } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { addToastSpy, toastModuleMock } from '@/test/toastMock';

vi.mock('@dice-jar/browser/toast', () => toastModuleMock());

import { CustomArcanaList } from '../CustomArcanaList';
import type { CustomArcanum } from '@/model';

const SEEDED: CustomArcanum = {
  id: 'a1',
  tab: 'minor',
  name: 'Homebrew Idol',
  description: 'A small idol.',
  parts: [
    { id: 'p1', kind: 'list', label: 'Rites', items: [{ id: 'i1', text: 'Light a candle', checked: false }] },
    { id: 'p2', kind: 'track', label: 'Favor', max: 3, value: 0 },
  ],
};

// The component saves through an updater, so apply it to the list the way useOptimisticField does.
const setup = (arcana: CustomArcanum[], tab: 'minor' | 'major' = 'minor') => {
  const save = vi.fn<ComponentProps<typeof CustomArcanaList>['save']>(() => Promise.resolve());
  const view = render(<CustomArcanaList tab={tab} arcana={arcana} save={save} />);
  const applied = () => save.mock.calls.at(-1)![0](arcana) as CustomArcanum[];
  return { save, applied, view };
};

describe('CustomArcanaList', () => {
  it('shows only the arcana of its own tab', () => {
    setup([SEEDED], 'major');
    expect(screen.queryByText('Homebrew Idol')).not.toBeInTheDocument();
  });

  it('checks a list box and saves it', async () => {
    const user = userEvent.setup();
    const { applied } = setup([SEEDED]);
    await user.click(screen.getByLabelText('Light a candle'));
    const part = applied()[0]!.parts[0]!;
    expect(part.kind === 'list' && part.items[0]!.checked).toBe(true);
  });

  it('fills a track dot and saves it', async () => {
    const user = userEvent.setup();
    const { applied } = setup([SEEDED]);
    await user.click(screen.getAllByRole('button', { name: 'Use 2' })[0]!);
    const part = applied()[0]!.parts[1]!;
    expect(part.kind === 'track' && part.value).toBe(2);
  });

  it('removes an arcanum and names its id for the merge', async () => {
    const user = userEvent.setup();
    const { save, applied } = setup([SEEDED]);
    await user.click(screen.getByRole('button', { name: 'Remove Homebrew Idol' }));
    expect(applied()).toEqual([]);
    expect(save.mock.calls.at(-1)![1]).toBe('a1');
  });

  it('saves Undo only after the removal has settled, so the restored card is not lost', async () => {
    const user = userEvent.setup();
    let settle!: () => void;
    const { save } = setup([SEEDED]);
    save.mockImplementationOnce(() => new Promise<void>((resolve) => (settle = resolve)));
    await user.click(screen.getByRole('button', { name: 'Remove Homebrew Idol' }));
    addToastSpy.mock.calls.at(-1)![3].onPress();
    expect(save).toHaveBeenCalledTimes(1);
    settle();
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
  });

  it('shows a note from another device in place of an unedited draft, and does not save it back', async () => {
    const user = userEvent.setup();
    const withNote = (value: string): CustomArcanum => ({ ...SEEDED, parts: [{ id: 'n', kind: 'text', label: 'Notes', value }] });
    const save = vi.fn();
    const { rerender } = render(<CustomArcanaList tab="minor" arcana={[withNote('X')]} save={save} />);
    rerender(<CustomArcanaList tab="minor" arcana={[withNote('Y')]} save={save} />);
    const box = screen.getByLabelText('Notes');
    expect(box).toHaveValue('Y');
    await user.click(box);
    await user.tab();
    expect(save).not.toHaveBeenCalled();
  });

  it('creates an arcanum with the three part types for its tab', async () => {
    const user = userEvent.setup();
    const { applied } = setup([], 'major');
    await user.click(screen.getByRole('button', { name: 'Create custom arcanum' }));
    await user.type(screen.getByLabelText('Name'), 'Moon Lens');
    await user.click(screen.getByRole('button', { name: 'Text box' }));
    await user.type(screen.getByLabelText('Text box label'), 'Notes');
    await user.click(screen.getByRole('button', { name: 'Checkbox list' }));
    await user.type(screen.getByLabelText('Checkbox list label'), 'Tasks');
    await user.type(screen.getByLabelText('Checkboxes'), 'One\nTwo');
    await user.click(screen.getByRole('button', { name: 'Checkbox track' }));
    await user.type(screen.getByLabelText('Checkbox track label'), 'Charge');
    await user.click(screen.getByRole('button', { name: 'Create' }));
    const [made] = applied();
    expect(made).toMatchObject({ name: 'Moon Lens', tab: 'major' });
    expect(made!.parts.map((p) => p.kind)).toEqual(['text', 'list', 'track']);
    const list = made!.parts[1]!;
    expect(list.kind === 'list' && list.items.map((i) => i.text)).toEqual(['One', 'Two']);
  });

  it('keeps Create disabled until the arcanum has a name, and every part a label and checkboxes', async () => {
    const user = userEvent.setup();
    setup([]);
    await user.click(screen.getByRole('button', { name: 'Create custom arcanum' }));
    expect(screen.getByRole('button', { name: 'Create' })).toBeDisabled();
    await user.type(screen.getByLabelText('Name'), 'Moon Lens');
    expect(screen.getByRole('button', { name: 'Create' })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Checkbox list' }));
    expect(screen.getByRole('button', { name: 'Create' })).toBeDisabled();
    await user.type(screen.getByLabelText('Checkbox list label'), 'Tasks');
    expect(screen.getByRole('button', { name: 'Create' })).toBeDisabled();
    await user.type(screen.getByLabelText('Checkboxes'), 'One');
    expect(screen.getByRole('button', { name: 'Create' })).toBeEnabled();
  });
});
