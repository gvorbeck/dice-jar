// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StepNav } from './StepNav';

afterEach(cleanup);

describe('StepNav', () => {
  it('lists the steps in a nav, with the current one marked', () => {
    render(<StepNav label="Creation steps" steps={['Stats', 'Class']} step={1} onStep={() => {}} />);
    const nav = screen.getByRole('navigation', { name: 'Creation steps' });
    const buttons = within(nav).getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual(['1 Stats', '2 Class']);
    expect(buttons[0]?.hasAttribute('aria-current')).toBe(false);
    expect(buttons[1]?.getAttribute('aria-current')).toBe('step');
    expect(buttons[1]?.classList.contains('steps__step')).toBe(true);
    expect(nav.querySelector('ol.steps .steps__number')?.textContent).toBe('1');
  });

  it('calls onStep with the step pressed', async () => {
    const onStep = vi.fn();
    render(<StepNav label="Creation steps" steps={['Stats', 'Class']} step={0} onStep={onStep} />);
    await userEvent.click(screen.getByRole('button', { name: /Class/ }));
    expect(onStep).toHaveBeenCalledWith(1);
  });

  it('scrolls a strip that is too narrow to the current step, and moves nothing else', () => {
    const rect = (left: number, right: number) => ({ left, right }) as DOMRect;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return this.matches('[aria-current]') ? rect(300, 420) : rect(0, 200);
    });
    render(<StepNav label="Sections" steps={['Stats', 'Class']} step={1} onStep={() => {}} />);
    expect(screen.getByRole('list').scrollLeft).toBe(220);
    vi.restoreAllMocks();
  });

  it('draws each step’s mark after its name', () => {
    render(
      <StepNav label="Creation steps" steps={['Stats', 'Class']} step={0} onStep={() => {}} mark={(i) => (i === 0 ? 'done' : 'open')} />,
    );
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['1 Statsdone', '2 Classopen']);
  });
});
