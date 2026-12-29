import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/test/renderWithProviders';
import { Introductions } from '../Introductions';

describe('Introductions', () => {
  it('gives each answer box its own name', async () => {
    renderWithProviders(<Introductions config={{ step3: 'Third.', step4Questions: [], step6Questions: [] }} />);
    screen.queryByRole('button', { name: /introductions/i })?.click();
    const names = (await screen.findAllByRole('textbox')).map((box) => box.getAttribute('aria-label'));
    expect(names).toEqual([1, 2, 3, 4, 6].map((n) => `Your answer to introduction ${n}`));
  });
});
