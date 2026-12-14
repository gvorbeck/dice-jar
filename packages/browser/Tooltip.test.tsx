// @vitest-environment jsdom
import { afterEach, describe, it, expect } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Tooltip } from './Tooltip';

afterEach(cleanup);

// user-event's hover leaves PointerEvent.pointerType empty, which React Aria ignores, and bare fireEvent hovers are ignored
// until a real pointer has entered and left; so do that, then send the hover React Aria accepts.
const hover = async (el: HTMLElement) => {
  await userEvent.hover(el);
  await userEvent.unhover(el);
  fireEvent.pointerEnter(el, { pointerType: 'mouse' });
  fireEvent.pointerMove(el, { pointerType: 'mouse' });
};

describe('Tooltip', () => {
  it('shows on hover with the BEM classes and hides on leave', async () => {
    render(
      <Tooltip content="Hint">
        <button>Anchor</button>
      </Tooltip>,
    );
    expect(screen.queryByRole('tooltip')).toBeNull();
    const anchor = screen.getByRole('button', { name: 'Anchor' });
    await hover(anchor);
    const tip = await screen.findByRole('tooltip');
    expect(tip.textContent).toBe('Hint');
    expect(tip.classList.contains('tooltip')).toBe(true);
    expect(tip.querySelector('.tooltip__arrow svg')).toBeTruthy();
    fireEvent.pointerLeave(anchor, { pointerType: 'mouse' });
    await expect.poll(() => screen.queryByRole('tooltip')).toBeNull();
  });

  it('shows on keyboard focus and Escape closes it', async () => {
    const user = userEvent.setup();
    render(
      <Tooltip content="Hint">
        <button>Anchor</button>
      </Tooltip>,
    );
    await user.tab();
    expect(await screen.findByRole('tooltip')).toBeTruthy();
    await user.keyboard('{Escape}');
    await expect.poll(() => screen.queryByRole('tooltip')).toBeNull();
  });

  it('takes the side as data-placement', async () => {
    const user = userEvent.setup();
    render(
      <Tooltip content="Hint" side="bottom">
        <button>Anchor</button>
      </Tooltip>,
    );
    await user.tab();
    expect((await screen.findByRole('tooltip')).getAttribute('data-placement')).toBe('bottom');
  });

  it('shows only the trigger when the content is empty', async () => {
    const user = userEvent.setup();
    render(
      <Tooltip content="  ">
        <button>Anchor</button>
      </Tooltip>,
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Anchor' })).toBe(document.activeElement);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('plain wraps an icon in a focusable image named by the tooltip, with the class added', async () => {
    const user = userEvent.setup();
    render(
      <Tooltip content="Hint" plain className="extra">
        <svg />
      </Tooltip>,
    );
    await user.tab();
    const img = screen.getByRole('img', { name: 'Hint' });
    expect(document.activeElement).toBe(img);
    expect(img.className).toBe('tooltip__wrapper extra');
    expect(await screen.findByRole('tooltip')).toBeTruthy();
  });

  it('plain with noTabStop is skipped by Tab, and hidden sets data-hidden', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Tooltip content="Hint" plain noTabStop hidden>
          <svg />
        </Tooltip>
        <button>Next</button>
      </>,
    );
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('img', { name: 'Hint' }).hasAttribute('data-hidden')).toBe(true);
  });
});
