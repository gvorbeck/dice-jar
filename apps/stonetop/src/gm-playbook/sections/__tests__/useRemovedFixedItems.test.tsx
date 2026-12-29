import { describe, it, expect, vi } from 'vitest';
import { renderHook, act, fireEvent, screen } from '@testing-library/react';
import { ToastProvider } from '@dice-jar/browser';
import { ToastEntry } from '@/ui/Toast/Toast';
import type { SteadingData } from '@/model';
import { useRemovedFixedItems } from '../useRemovedFixedItems';

const wrapper = ({ children }: { children: React.ReactNode }) => <ToastProvider Entry={ToastEntry}>{children}</ToastProvider>;
type Patch = Partial<SteadingData>;

const setup = (removed: string[] = []) => {
  const onSave = vi.fn<(patch: Patch) => Promise<void>>().mockResolvedValue(undefined);
  const { result } = renderHook(() => useRemovedFixedItems(removed, onSave), { wrapper });
  const lastPatch = () => onSave.mock.lastCall![0];
  const undo = () => act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Undo' })));
  return { result, onSave, lastPatch, undo };
};

describe('useRemovedFixedItems', () => {
  it('removes a label by adding it to the list, and offers Undo', async () => {
    const { result, lastPatch } = setup();
    await act(async () => result.current.handleRemoveFixed('Village militia'));
    expect(lastPatch()).toEqual({ removedFixedItems: ['Village militia'] });
    expect(result.current.localRemovedFixed).toEqual(['Village militia']);
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument();
  });

  it('Undo takes the label out of the list and sends it as restored', async () => {
    const { result, lastPatch, undo } = setup();
    await act(async () => result.current.handleRemoveFixed('Village militia'));
    await undo();
    expect(lastPatch()).toEqual({ removedFixedItems: [], restoredFixedItems: ['Village militia'] });
    expect(result.current.localRemovedFixed).toEqual([]);
  });

  it('Undo of the first removal keeps a label removed after it', async () => {
    const { result, lastPatch } = setup();
    await act(async () => result.current.handleRemoveFixed('Village militia'));
    await act(async () => result.current.handleRemoveFixed('Palisade'));
    await act(async () => void fireEvent.click(screen.getAllByRole('button', { name: 'Undo' })[0]!));
    expect(lastPatch().removedFixedItems).toEqual(['Palisade']);
    expect(lastPatch().restoredFixedItems).toEqual(['Village militia']);
  });

  it('does nothing, and offers no Undo, for a label already removed', async () => {
    const { result, onSave } = setup(['Village militia']);
    await act(async () => result.current.handleRemoveFixed('Village militia'));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });
});
