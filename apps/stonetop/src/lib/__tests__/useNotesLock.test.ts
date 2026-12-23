import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useNotesLock } from '../useNotesLock';
import { NOTES_CLIENT_ID, NOTES_HEARTBEAT_MS, NOTES_IDLE_MS, NOTES_STALE_MS } from '@/lib/sharedNotes';
import type { NotesLock } from '@/model';

// Settle pending promise callbacks (claim/release resolution) without advancing timers.
const flush = () => act(async () => {});

const setup = (initialLock?: NotesLock) => {
  let html = '<p>draft</p>';
  const claim = vi.fn(() => Promise.resolve(true));
  const refresh = vi.fn(() => Promise.resolve());
  const release = vi.fn<(html: string) => Promise<void>>(() => Promise.resolve());
  const save = vi.fn<(html: string) => Promise<void>>(() => Promise.resolve());
  const onClaimRejected = vi.fn();
  const hook = renderHook(
    ({ lock }: { lock: NotesLock | undefined }) =>
      useNotesLock({ lock, getHtml: () => html, claim, refresh, release, save, onClaimRejected }),
    { initialProps: { lock: initialLock } },
  );
  return {
    ...hook,
    claim,
    refresh,
    release,
    save,
    onClaimRejected,
    setHtml: (next: string) => {
      html = next;
    },
  };
};

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('useNotesLock', () => {
  it('claims the lock on the first change only', async () => {
    const { result, claim } = setup();
    act(() => {
      result.current.noteChange();
    });
    await flush();
    act(() => {
      result.current.noteChange();
    });
    await flush();
    expect(claim).toHaveBeenCalledTimes(1);
  });

  it('heartbeats at most once per NOTES_HEARTBEAT_MS while held', async () => {
    const { result, refresh } = setup();
    act(() => {
      result.current.noteChange();
    });
    await flush();

    act(() => {
      vi.advanceTimersByTime(NOTES_HEARTBEAT_MS - 1);
      result.current.noteChange();
    });
    expect(refresh).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
      result.current.noteChange();
    });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('saves and releases NOTES_IDLE_MS after the last change, with the content at that moment', async () => {
    const { result, release, setHtml } = setup();
    act(() => {
      result.current.noteChange();
    });
    await flush();

    act(() => {
      vi.advanceTimersByTime(NOTES_IDLE_MS - 1);
      result.current.noteChange();
    });
    act(() => {
      vi.advanceTimersByTime(NOTES_IDLE_MS - 1);
    });
    expect(release).not.toHaveBeenCalled();

    setHtml('<p>final</p>');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(release).toHaveBeenCalledTimes(1);
    expect(release).toHaveBeenCalledWith('<p>final</p>');

    await flush();
    expect(result.current.isBusy()).toBe(false);
  });

  it('claims again on the next change after a release', async () => {
    const { result, claim } = setup();
    act(() => {
      result.current.noteChange();
    });
    await flush();
    act(() => {
      vi.advanceTimersByTime(NOTES_IDLE_MS);
    });
    await flush();

    act(() => {
      result.current.noteChange();
    });
    expect(claim).toHaveBeenCalledTimes(2);
  });

  it('saves on blur without releasing, and only when there are unsaved changes', async () => {
    const { result, save, release } = setup();
    act(() => {
      result.current.noteBlur();
    });
    expect(save).not.toHaveBeenCalled();

    act(() => {
      result.current.noteChange();
    });
    await flush();
    act(() => {
      result.current.noteBlur();
    });
    expect(save).toHaveBeenCalledWith('<p>draft</p>');
    expect(release).not.toHaveBeenCalled();

    // A second blur with nothing new typed doesn't write again.
    act(() => {
      result.current.noteBlur();
    });
    expect(save).toHaveBeenCalledTimes(1);

    // The lock is still released on the idle timer.
    act(() => {
      vi.advanceTimersByTime(NOTES_IDLE_MS);
    });
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('discards the edit and never releases when another tab won the claim', async () => {
    const { result, claim, release, onClaimRejected } = setup();
    claim.mockResolvedValueOnce(false);
    act(() => {
      result.current.noteChange();
    });
    await flush();

    expect(onClaimRejected).toHaveBeenCalledTimes(1);
    expect(result.current.isBusy()).toBe(false);
    act(() => {
      vi.advanceTimersByTime(NOTES_IDLE_MS);
    });
    expect(release).not.toHaveBeenCalled();
  });

  // Offline, the claim transaction fails. Nobody else is known to hold the lock, so the text stays and is saved plainly.
  it('keeps and saves the text when the claim fails', async () => {
    const { result, claim, save, release, onClaimRejected, setHtml } = setup();
    claim.mockRejectedValue(new Error('offline')); // the connection stays away
    act(() => {
      result.current.noteChange();
    });
    await flush();
    expect(onClaimRejected).not.toHaveBeenCalled();
    expect(result.current.isBusy()).toBe(true);

    setHtml('<p>more</p>');
    act(() => {
      result.current.noteChange();
      vi.advanceTimersByTime(NOTES_IDLE_MS);
    });
    await flush();
    expect(save).toHaveBeenCalledWith('<p>more</p>');
    expect(release).not.toHaveBeenCalled();
    expect(result.current.isBusy()).toBe(false);
  });

  it('does not write again at idle what a blur already saved without the lock', async () => {
    const { result, claim, save } = setup();
    claim.mockRejectedValueOnce(new Error('offline'));
    act(() => {
      result.current.noteChange();
    });
    await flush();
    act(() => {
      result.current.noteBlur();
      vi.advanceTimersByTime(NOTES_IDLE_MS);
    });
    await flush();
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('saves the typed text when the claim fails after the editor is gone', async () => {
    const { result, claim, save, unmount, setHtml } = setup();
    let fail: (e: Error) => void = () => {};
    claim.mockReturnValueOnce(
      new Promise<boolean>((_, reject) => {
        fail = reject;
      }),
    );
    act(() => {
      result.current.noteChange();
    });
    unmount();
    setHtml('');
    fail(new Error('offline'));
    await flush();
    expect(save).toHaveBeenCalledWith('<p>draft</p>');
  });

  it('saves plainly when the release fails', async () => {
    const { result, release, save } = setup();
    release.mockRejectedValueOnce(new Error('offline'));
    act(() => {
      result.current.noteChange();
    });
    await flush();
    act(() => {
      vi.advanceTimersByTime(NOTES_IDLE_MS);
    });
    await flush();
    expect(save).toHaveBeenCalledWith('<p>draft</p>');
  });

  it('writes nothing when an old release fails after the player typed more', async () => {
    const { result, claim, release, save, setHtml } = setup();
    let fail: (e: Error) => void = () => {};
    release.mockReturnValueOnce(
      new Promise<void>((_, reject) => {
        fail = reject;
      }),
    );
    act(() => {
      result.current.noteChange();
    });
    await flush();
    act(() => {
      vi.advanceTimersByTime(NOTES_IDLE_MS);
    });
    setHtml('<p>refused</p>');
    claim.mockResolvedValueOnce(false);
    act(() => {
      result.current.noteChange();
    });
    fail(new Error('offline'));
    await flush();
    expect(save).not.toHaveBeenCalled();
  });

  it('releases as soon as a slow claim lands if the idle timer already fired', async () => {
    const { result, claim, release } = setup();
    let resolveClaim: (v: boolean) => void = () => {};
    claim.mockReturnValueOnce(
      new Promise<boolean>((r) => {
        resolveClaim = r;
      }),
    );
    act(() => {
      result.current.noteChange();
    });
    act(() => {
      vi.advanceTimersByTime(NOTES_IDLE_MS);
    });
    expect(release).not.toHaveBeenCalled();

    resolveClaim(true);
    await flush();
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('stays busy after a failed write so remote content cannot overwrite the unsaved text', async () => {
    const { result, release, save } = setup();
    release.mockRejectedValueOnce(new Error('offline'));
    save.mockRejectedValueOnce(new Error('offline'));
    act(() => {
      result.current.noteChange();
    });
    await flush();
    act(() => {
      vi.advanceTimersByTime(NOTES_IDLE_MS);
    });
    await flush();
    expect(result.current.isBusy()).toBe(true);
  });

  it('is busy while holding the lock', async () => {
    const { result } = setup();
    expect(result.current.isBusy()).toBe(false);
    act(() => {
      result.current.noteChange();
    });
    expect(result.current.isBusy()).toBe(true);
  });

  it('releases on unmount while holding the lock', async () => {
    const { result, release, unmount } = setup();
    act(() => {
      result.current.noteChange();
    });
    await flush();
    unmount();
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('releases when the page is hidden', async () => {
    const { result, release } = setup();
    act(() => {
      result.current.noteChange();
    });
    await flush();
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    expect(release).toHaveBeenCalledTimes(1);
  });

  it("reports another tab's lock as typing until it goes NOTES_STALE_MS without changing", () => {
    const { result, rerender } = setup({ clientId: 'other-tab', at: 1 });
    expect(result.current.othersTyping).toBe(true);

    act(() => {
      vi.advanceTimersByTime(NOTES_STALE_MS - 1);
    });
    // A heartbeat re-stamps the lock and restarts the window.
    rerender({ lock: { clientId: 'other-tab', at: 2 } });
    act(() => {
      vi.advanceTimersByTime(NOTES_STALE_MS - 1);
    });
    expect(result.current.othersTyping).toBe(true);

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.othersTyping).toBe(false);

    // Released by the holder.
    rerender({ lock: { clientId: 'other-tab', at: 3 } });
    expect(result.current.othersTyping).toBe(true);
    rerender({ lock: undefined });
    expect(result.current.othersTyping).toBe(false);
  });

  it("never reports this tab's own lock as someone else typing", () => {
    const { result } = setup({ clientId: NOTES_CLIENT_ID, at: 1 });
    expect(result.current.othersTyping).toBe(false);
  });
});

describe('a note left before its lock arrives', () => {
  it('is saved as typed, not as the closed editor reads', async () => {
    const { result, unmount, release, setHtml } = setup();
    act(() => {
      result.current.noteChange();
    });
    setHtml(''); // the editor is gone
    unmount();
    await flush();
    expect(release).toHaveBeenCalledWith('<p>draft</p>');
  });
});

describe('after a failed lock step', () => {
  it('does not save over a player who has since taken the lock', async () => {
    const { result, rerender, claim, save, release, onClaimRejected } = setup();
    claim.mockRejectedValueOnce(new Error('offline'));
    act(() => {
      result.current.noteChange();
    });
    await flush();
    rerender({ lock: { clientId: 'another-tab', at: 1 } });
    act(() => {
      vi.advanceTimersByTime(NOTES_IDLE_MS);
    });
    await flush();
    expect(save).not.toHaveBeenCalled();
    expect(release).not.toHaveBeenCalled();
    expect(onClaimRejected).toHaveBeenCalledTimes(1);
  });
});

describe('a claim that fails after another player took the lock', () => {
  it('writes nothing', async () => {
    const { result, rerender, claim, save, onClaimRejected } = setup();
    let fail: (error: Error) => void = () => {};
    claim.mockReturnValueOnce(new Promise<boolean>((_, reject) => (fail = reject)));
    act(() => {
      result.current.noteChange();
    });
    rerender({ lock: { clientId: 'another-tab', at: 1 } });
    fail(new Error('contention'));
    await flush();
    act(() => {
      vi.advanceTimersByTime(NOTES_IDLE_MS);
    });
    await flush();
    expect(save).not.toHaveBeenCalled();
    expect(onClaimRejected).toHaveBeenCalledTimes(1);
  });
});

describe("text that another player's lock would discard", () => {
  it('is handed back when it could not be saved earlier', async () => {
    const { result, rerender, claim, onClaimRejected, setHtml } = setup();
    claim.mockRejectedValueOnce(new Error('offline'));
    act(() => {
      result.current.noteChange();
    });
    await flush();
    setHtml('<p>much typing</p>');
    act(() => {
      result.current.noteChange();
    });
    rerender({ lock: { clientId: 'another-tab', at: 1 } });
    expect(onClaimRejected).toHaveBeenCalledWith(true);
  });

  it('is not handed back once a later turn saved it', async () => {
    const { result, claim, save, onClaimRejected } = setup();
    claim.mockRejectedValueOnce(new Error('offline'));
    save.mockRejectedValueOnce(new Error('denied'));
    const turn = async () => {
      act(() => {
        result.current.noteChange();
      });
      await flush();
      act(() => {
        vi.advanceTimersByTime(NOTES_IDLE_MS);
      });
      await flush();
    };
    await turn(); // the plain save fails
    await turn(); // the claim and the release work
    claim.mockResolvedValueOnce(false);
    await turn();
    expect(onClaimRejected).toHaveBeenCalledWith(false);
  });

  it('is not handed back when a later release worked after an earlier one failed late', async () => {
    const { result, claim, release, onClaimRejected, setHtml } = setup();
    let fail: (error: Error) => void = () => {};
    release.mockReturnValueOnce(new Promise<void>((_, reject) => (fail = reject)));
    const turn = async (html: string) => {
      setHtml(html);
      act(() => {
        result.current.noteChange();
      });
      await flush();
    };
    const idle = async () => {
      act(() => {
        vi.advanceTimersByTime(NOTES_IDLE_MS);
      });
      await flush();
    };
    await turn('<p>one</p>');
    await idle(); // its release is still on its way
    await turn('<p>two</p>');
    fail(new Error('contention'));
    await flush();
    await idle(); // this release works
    claim.mockResolvedValueOnce(false);
    await turn('<p>three</p>');
    expect(onClaimRejected).toHaveBeenCalledWith(false);
  });

  it('is handed back when newer text failed to save before an old release worked', async () => {
    const { result, claim, release, save, onClaimRejected, setHtml } = setup();
    let finish: () => void = () => {};
    release.mockReturnValueOnce(new Promise<void>((resolve) => (finish = resolve)));
    act(() => {
      result.current.noteChange();
    });
    await flush();
    act(() => {
      vi.advanceTimersByTime(NOTES_IDLE_MS); // its release is still on its way
    });
    let refuse: (claimed: boolean) => void = () => {};
    claim.mockReturnValueOnce(new Promise<boolean>((resolve) => (refuse = resolve)));
    save.mockRejectedValueOnce(new Error('denied'));
    setHtml('<p>newer text</p>');
    act(() => {
      result.current.noteChange();
    });
    act(() => {
      window.dispatchEvent(new Event('pagehide')); // saves the newer text, and fails
    });
    await flush();
    finish();
    await flush();
    refuse(false);
    await flush();
    expect(onClaimRejected).toHaveBeenCalledWith(true);
  });

  it('is not handed back when an old release failed after a newer one worked', async () => {
    const { result, claim, release, onClaimRejected, setHtml } = setup();
    let fail: (error: Error) => void = () => {};
    release.mockReturnValueOnce(new Promise<void>((_, reject) => (fail = reject)));
    const turn = async (html: string) => {
      setHtml(html);
      act(() => {
        result.current.noteChange();
      });
      await flush();
      act(() => {
        vi.advanceTimersByTime(NOTES_IDLE_MS);
      });
      await flush();
    };
    await turn('<p>one</p>');
    await turn('<p>two</p>');
    fail(new Error('contention'));
    await flush();
    claim.mockResolvedValueOnce(false);
    await turn('<p>three</p>');
    expect(onClaimRejected).toHaveBeenCalledWith(false);
  });

  it('leaves the box open to other players when an old save failed and a newer write worked', async () => {
    const { result, release, save } = setup();
    let refuse: (error: Error) => void = () => {};
    let finish: () => void = () => {};
    save.mockReturnValueOnce(new Promise<void>((_, reject) => (refuse = reject)));
    release.mockReturnValueOnce(new Promise<void>((resolve) => (finish = resolve)));
    act(() => {
      result.current.noteChange();
    });
    await flush();
    act(() => {
      result.current.noteBlur(); // a plain save, still on its way
      vi.advanceTimersByTime(NOTES_IDLE_MS); // then the release
    });
    refuse(new Error('denied'));
    await flush();
    finish();
    await flush();
    expect(result.current.isBusy()).toBe(false);
  });

  it('is not handed back for the first keys of a refused claim', async () => {
    const { result, claim, onClaimRejected } = setup();
    claim.mockResolvedValueOnce(false);
    act(() => {
      result.current.noteChange();
    });
    await flush();
    expect(onClaimRejected).toHaveBeenCalledWith(false);
  });
});

describe('a page that is hidden while the lock step waits', () => {
  it('saves what is typed', () => {
    const { result, claim, save, setHtml } = setup();
    claim.mockReturnValueOnce(new Promise<boolean>(() => {}));
    setHtml('<p>last words</p>');
    act(() => {
      result.current.noteChange();
    });
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    expect(save).toHaveBeenCalledWith('<p>last words</p>');
  });
});

describe('a tab that saves without the lock, because its claim failed', () => {
  const unlocked = async () => {
    const tab = setup();
    tab.claim.mockRejectedValueOnce(new Error('offline'));
    act(() => tab.result.current.noteChange());
    await flush();
    return tab;
  };

  it('claims again while the player types, and hands the text back when another tab has the lock', async () => {
    const tab = await unlocked();
    tab.claim.mockResolvedValueOnce(false);
    act(() => tab.result.current.noteChange());
    await flush();
    expect(tab.claim).toHaveBeenCalledTimes(2);
    expect(tab.claim).toHaveBeenLastCalledWith(true); // quiet: no toast for each retry
    expect(tab.onClaimRejected).toHaveBeenCalledWith(true);
    await act(async () => void vi.advanceTimersByTime(NOTES_IDLE_MS));
    expect(tab.save).not.toHaveBeenCalled();
  });

  it('holds the lock once a later claim works', async () => {
    const tab = await unlocked();
    act(() => tab.result.current.noteChange());
    await flush();
    await act(async () => void vi.advanceTimersByTime(NOTES_IDLE_MS));
    expect(tab.release).toHaveBeenCalledWith('<p>draft</p>');
  });

  it('gives up a lock that lands after it saved and left', async () => {
    const tab = await unlocked();
    let land!: (claimed: boolean) => void;
    tab.claim.mockImplementationOnce(() => new Promise<boolean>((resolve) => (land = resolve)));
    act(() => tab.result.current.noteChange());
    await act(async () => void vi.advanceTimersByTime(NOTES_IDLE_MS));
    land(true);
    await flush();
    expect(tab.release).toHaveBeenCalledWith('<p>draft</p>');
  });
});

it('saves what is typed when the page starts to unload during a claim', () => {
  const tab = setup();
  tab.claim.mockImplementation(() => new Promise<boolean>(() => {}));
  act(() => tab.result.current.noteChange());
  act(() => void window.dispatchEvent(new Event('beforeunload')));
  expect(tab.save).toHaveBeenCalledWith('<p>draft</p>');
});

it('hands the text back when a claim is refused while an earlier release has no answer', async () => {
  const tab = setup();
  act(() => tab.result.current.noteChange());
  await flush();
  tab.release.mockImplementationOnce(() => new Promise<void>(() => {}));
  await act(async () => void vi.advanceTimersByTime(NOTES_IDLE_MS));
  tab.claim.mockResolvedValueOnce(false);
  act(() => tab.result.current.noteChange());
  await flush();
  expect(tab.onClaimRejected).toHaveBeenCalledWith(true);
});
