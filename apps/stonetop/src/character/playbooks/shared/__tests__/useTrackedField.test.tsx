import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useTrackedField } from '../useTrackedField';
import type { PlaybookFeatures } from '@/model';

type SaveDebounced = (patch: Partial<PlaybookFeatures>) => void;
type FlushDebounce = (patch: Partial<PlaybookFeatures>) => Promise<void>;

const typeInto = (value: string) => ({ target: { value } }) as React.ChangeEvent<HTMLInputElement>;

// This hook owns no timers of its own — the debounce lives in useCrewSave — so
// real timers are safe here.
afterEach(() => {
  vi.clearAllMocks();
});

describe('useTrackedField', () => {
  it('takes the text into the field and hands it to the delayed save', () => {
    const saveDebounced = vi.fn<SaveDebounced>();
    const flushDebounce = vi.fn<FlushDebounce>().mockResolvedValue(undefined);
    const { result } = renderHook(() => useTrackedField('', 'animalHp', saveDebounced, flushDebounce));

    act(() => {
      result.current.handleChange(typeInto('12'));
    });
    expect(result.current.value).toBe('12');
    expect(saveDebounced).toHaveBeenCalledWith({ animalHp: '12' });
  });

  it('flushes the latest typed value on blur, not the one the field started with', async () => {
    const saveDebounced = vi.fn<SaveDebounced>();
    const flushDebounce = vi.fn<FlushDebounce>().mockResolvedValue(undefined);
    const { result } = renderHook(() => useTrackedField('3', 'animalArmor', saveDebounced, flushDebounce));

    act(() => {
      result.current.handleChange(typeInto('4'));
    });
    act(() => {
      result.current.handleChange(typeInto('5'));
    });
    await act(async () => {
      result.current.handleBlur();
    });

    expect(flushDebounce).toHaveBeenCalledWith({ animalArmor: '5' });
  });

  it('takes plain text in `change`, for a shared Field, and saves it like `handleChange`', () => {
    const saveDebounced = vi.fn<SaveDebounced>();
    const flushDebounce = vi.fn<FlushDebounce>().mockResolvedValue(undefined);
    const { result } = renderHook(() => useTrackedField('', 'animalName', saveDebounced, flushDebounce));

    act(() => {
      result.current.change('Bramble');
    });
    expect(result.current.value).toBe('Bramble');
    expect(saveDebounced).toHaveBeenCalledWith({ animalName: 'Bramble' });
  });
});
