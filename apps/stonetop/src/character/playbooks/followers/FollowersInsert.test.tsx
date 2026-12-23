import { describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { addToastSpy, toastModuleMock } from '@/test/toastMock';
import { FollowersInsert } from './FollowersInsert';
import type { CharacterData } from '@/model';

vi.mock('@dice-jar/browser/toast', () => toastModuleMock());

const data = (bram: string) =>
  ({
    playbookFeatures: {
      followers: [
        { id: 'a', name: 'Ada' },
        { id: 'b', name: bram },
      ],
    },
  }) as unknown as CharacterData;

describe('a follower edit', () => {
  it('sends only the follower this tab changed, so another device keeps its edit', async () => {
    const onSave = vi.fn<(patch: Partial<CharacterData>) => Promise<void>>(async () => {});
    const user = userEvent.setup();
    const { rerender } = render(<FollowersInsert data={data('Bram')} onSave={onSave} />);
    await user.type(screen.getAllByDisplayValue('Ada')[0]!, '!');
    // Another device renames Bram while this edit waits to save.
    rerender(<FollowersInsert data={data('Bramble')} onSave={onSave} />);
    await user.tab();
    expect(onSave.mock.lastCall?.[0].playbookFeatures?.followers?.map((f) => f.name)).toEqual(['Ada!']);
  });
});

describe('followers saved before followers had ids', () => {
  it('are all sent with the first edit, so that none is lost', async () => {
    const old = { playbookFeatures: { followers: [{ name: 'Ada' }, { name: 'Bram' }] } } as unknown as CharacterData;
    const onSave = vi.fn<(patch: Partial<CharacterData>) => Promise<void>>(async () => {});
    const user = userEvent.setup();
    render(<FollowersInsert data={old} onSave={onSave} />);
    await user.type(screen.getAllByDisplayValue('Ada')[0]!, '!');
    await user.tab();
    expect(onSave.mock.lastCall?.[0].playbookFeatures?.followers?.map((f) => f.name)).toEqual(['Ada!', 'Bram']);
  });
});

describe('a removed follower', () => {
  it('goes at once, and Undo puts it back in its place', async () => {
    const onSave = vi.fn<(patch: Partial<CharacterData>) => Promise<void>>(async () => {});
    const user = userEvent.setup();
    render(<FollowersInsert data={data('Bram')} onSave={onSave} />);
    await user.click(screen.getByRole('button', { name: 'Remove Ada' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onSave.mock.lastCall?.[0].removedFollowerIds).toEqual(['a']);

    const [message, , , action] = addToastSpy.mock.lastCall!;
    expect(message).toBe('Removed Ada');
    await act(async () => action.onPress());
    expect(onSave.mock.lastCall?.[0].playbookFeatures?.followers?.map((f) => f.name)).toEqual(['Ada']);
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Followers', 'Ada', 'Bram']);
  });
});

describe('Undo of a follower that came back first', () => {
  it('does not add it a second time', async () => {
    const onSave = vi.fn<(patch: Partial<CharacterData>) => Promise<void>>(async () => {});
    const user = userEvent.setup();
    const { rerender } = render(<FollowersInsert data={data('Bram')} onSave={onSave} />);
    await user.click(screen.getByRole('button', { name: 'Remove Ada' }));
    const [, , , action] = addToastSpy.mock.lastCall!;
    // Another device saved an edit to Ada that it made before it saw the removal.
    rerender(<FollowersInsert data={data('Bramble')} onSave={onSave} />);
    await act(async () => action.onPress());
    expect(screen.getAllByRole('button', { name: 'Remove Ada' })).toHaveLength(1);
  });
});
