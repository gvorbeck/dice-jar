import { describe, expect, it, vi } from 'vitest';
import { getErrorMessage, getInitials, handleServiceError } from './data';

describe('getInitials', () => {
  // A letter such as 𠮷 takes two code units, so name[0] would give half of it.
  it('takes the first letter of the first two words, whole', () => {
    expect([getInitials('brother  marcus jr'), getInitials('𠮷田 太郎'), getInitials(''), getInitials('E\u0301mile Zola')]).toEqual([
      'BM',
      '𠮷太',
      '?',
      'ÉZ',
    ]);
  });

  it('gives two visible letters when capitals or invisible letters are in the way', () => {
    expect([getInitials('ßa ßb'), getInitials('\u3164 Bo'), getInitials('ßa Bo')]).toEqual(['SS', 'B', 'SB']);
  });

  it('takes letters, not punctuation', () => {
    expect([getInitials('Jo - Smith'), getInitials("Sam 'Red' Fox"), getInitials('- .'), getInitials('Unit 7')]).toEqual([
      'JS',
      'SR',
      '?',
      'U7',
    ]);
  });

  it('keeps a mark that has no single code point with its letter', () => {
    expect(getInitials('q\u0301ira m\u030Ao')).toBe('Q\u0301M\u030A');
  });
});

describe('getErrorMessage', () => {
  it('reads an Error, a string, or falls back', () => {
    expect(getErrorMessage(new Error('boom'))).toBe('boom');
    expect(getErrorMessage('plain')).toBe('plain');
    expect(getErrorMessage(42)).toBe('An unexpected error occurred');
    expect(getErrorMessage(null, 'custom')).toBe('custom');
  });
});

describe('handleServiceError', () => {
  it('logs, then throws a ServiceError that keeps its action, context and cause', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const cause = new Error('network');
    let thrown: unknown;
    try {
      handleServiceError(cause, { action: 'save character', context: { id: 'c1' } });
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toMatchObject({
      name: 'ServiceError',
      message: 'Failed to save character',
      action: 'save character',
      context: { id: 'c1' },
      originalError: cause,
    });
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });

  it('uses the fallback message when given', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => handleServiceError('x', { action: 'load', fallbackMessage: 'Could not load' })).toThrow('Could not load');
  });
});
