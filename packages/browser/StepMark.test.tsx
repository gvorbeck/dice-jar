// @vitest-environment jsdom
import { afterEach, describe, it, expect } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { StepMark } from './StepMark';
import { StepNav } from './StepNav';

afterEach(cleanup);

describe('StepMark', () => {
  it('shows ! and says "has open items" for a step with open items', () => {
    const { container } = render(<StepMark open />);
    const mark = container.querySelector('.steps__flag');
    expect(mark?.textContent).toBe('! has open items');
    expect(mark?.hasAttribute('data-warn')).toBe(true);
    expect(mark?.hasAttribute('data-ok')).toBe(false);
    expect(container.querySelector('.sr-only')?.textContent).toBe(' has open items');
  });

  it('shows ✓ and says "complete" for a finished step', () => {
    const { container } = render(<StepMark open={false} />);
    const mark = container.querySelector('.steps__flag');
    expect(mark?.textContent).toBe('✓ complete');
    expect(mark?.hasAttribute('data-ok')).toBe(true);
    expect(mark?.hasAttribute('data-warn')).toBe(false);
  });

  it('gives each step button its status in its name', () => {
    render(
      <StepNav label="Creation steps" steps={['Stats', 'Class']} step={0} onStep={() => {}} mark={(i) => <StepMark open={i === 1} />} />,
    );
    expect(screen.getByRole('button', { name: /Stats.*complete/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Class.*has open items/ })).toBeTruthy();
  });
});
