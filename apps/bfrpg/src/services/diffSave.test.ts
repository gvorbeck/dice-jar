import { describe, it, expect, vi, beforeEach } from 'vitest';

const fs = vi.hoisted(() => ({
  getDoc: vi.fn(),
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
}));
vi.mock('firebase/firestore', () => ({
  ...fs,
  FieldPath: class {
    constructor(public path: string[]) {}
  },
  deleteField: () => 'DELETE',
}));

import { remember, saveDiff } from './diffSave';

const ref = {} as never;

describe('saveDiff', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fs.setDoc.mockResolvedValue(undefined);
    fs.updateDoc.mockResolvedValue(undefined);
  });

  it('writes a new document whole', async () => {
    await saveDiff(ref, 'new', { a: 1 });
    expect(fs.setDoc).toHaveBeenCalledWith(ref, { a: 1, updatedAt: expect.any(Number) });
    expect(fs.getDoc).not.toHaveBeenCalled();
  });

  it('stamps updatedAt only on a save that changes something, so a save with nothing new costs no write', async () => {
    remember('stamp', { a: 1, updatedAt: 5 });
    await saveDiff(ref, 'stamp', { a: 1, updatedAt: 5 });
    await saveDiff(ref, 'stamp', { a: 1 }); // a caller that dropped updatedAt doesn't delete it
    expect(fs.updateDoc).not.toHaveBeenCalled();
    await saveDiff(ref, 'stamp', { a: 2, updatedAt: 5 });
    const [, a, , updatedAt, stamp] = fs.updateDoc.mock.calls[0] as [unknown, { path: string }, unknown, { path: string }, number];
    expect([a.path, updatedAt.path]).toEqual(['a', 'updatedAt']);
    expect(stamp).toBeGreaterThan(5);
  });

  it('reads a named document this tab never read, and sends only what changed', async () => {
    fs.getDoc.mockResolvedValue({ exists: () => true, data: () => ({ a: 1, b: 2 }) });
    await saveDiff(ref, 'named', { a: 1, b: 3 }, true);
    expect(fs.setDoc).not.toHaveBeenCalled();
    expect(fs.updateDoc).toHaveBeenCalledTimes(1);
  });

  it('writes a named document whole when it does not exist yet', async () => {
    fs.getDoc.mockResolvedValue({ exists: () => false });
    await saveDiff(ref, 'named-new', { a: 1 }, true);
    expect(fs.setDoc).toHaveBeenCalledWith(ref, { a: 1, updatedAt: expect.any(Number) });
  });

  it('sends both again when two overlapping saves are refused', async () => {
    remember('overlap', { a: 1, b: 1 });
    const refusals: ((e: Error) => void)[] = [];
    fs.updateDoc.mockImplementation(() => new Promise((_ok, bad) => refusals.push(bad)));
    const first = saveDiff(ref, 'overlap', { a: 2, b: 1 });
    const second = saveDiff(ref, 'overlap', { a: 2, b: 2 });
    await Promise.resolve();
    refusals.forEach((refuse) => refuse(new Error('denied')));
    await Promise.allSettled([first, second]);
    fs.updateDoc.mockClear().mockResolvedValue(undefined);
    await saveDiff(ref, 'overlap', { a: 2, b: 2 });
    const sent = (fs.updateDoc.mock.calls[0] as { path?: string }[]).flatMap((x) => x?.path ?? []);
    expect(sent).toEqual(['a', 'b', 'updatedAt']);
  });
});
