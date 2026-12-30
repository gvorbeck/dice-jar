import { expect, it, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useBackOnlineToast } from './useBackOnlineToast';

const addToast = vi.fn();
vi.mock('@dice-jar/browser', () => ({ useToast: () => ({ addToast }) }));

it('toasts the return of the connection only', () => {
  renderHook(() => useBackOnlineToast());
  act(() => void window.dispatchEvent(new Event('offline')));
  expect(addToast).not.toHaveBeenCalled();
  act(() => void window.dispatchEvent(new Event('online')));
  expect(addToast).toHaveBeenCalledWith("You're back online! Any pending changes will be synced.", 'success');
});
