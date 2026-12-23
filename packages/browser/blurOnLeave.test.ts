// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { blurOnLeave } from './blurOnLeave';

describe('blurOnLeave', () => {
  it('leaves the focused box when the browser starts to leave the page, so the box saves', () => {
    const save = vi.fn();
    const input = document.body.appendChild(document.createElement('input'));
    input.addEventListener('blur', save);
    blurOnLeave();
    input.focus();
    window.dispatchEvent(new Event('beforeunload'));
    expect(save).toHaveBeenCalledTimes(1);
  });
});
