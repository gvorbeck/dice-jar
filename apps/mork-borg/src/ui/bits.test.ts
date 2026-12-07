import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Outcome } from './bits';

describe('Outcome', () => {
  it('marks the result word and keeps the rest of the line as it was', () => {
    expect(renderToStaticMarkup(createElement(Outcome, { text: 'd20 4 vs DR12: failure, fumble' }))).toBe(
      'd20 4 vs DR12: <span class="outcome" data-outcome="failure">failure</span>, fumble',
    );
    expect(renderToStaticMarkup(createElement(Outcome, { text: 'd6 3 = 3' }))).toBe('d6 3 = 3');
  });
});
