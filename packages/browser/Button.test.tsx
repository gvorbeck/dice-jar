// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Button } from './Button';

afterEach(cleanup);

it('is a button with the class btn, its variant and size, and the caller class', () => {
  render(
    <Button variant="primary" size="sm" className="extra">
      Go
    </Button>,
  );
  const b = screen.getByRole('button', { name: 'Go' });
  expect(b.className).toBe('btn extra');
  expect(b.getAttribute('data-variant')).toBe('primary');
  expect(b.getAttribute('data-size')).toBe('sm');
  expect(b.getAttribute('type')).toBe('button');
});

it('fires onPress, and not when disabled', () => {
  const onPress = vi.fn();
  const { rerender } = render(<Button onPress={onPress}>Go</Button>);
  fireEvent.click(screen.getByRole('button'));
  expect(onPress).toHaveBeenCalledTimes(1);
  rerender(
    <Button onPress={onPress} disabled>
      Go
    </Button>,
  );
  fireEvent.click(screen.getByRole('button'));
  expect(onPress).toHaveBeenCalledTimes(1);
});

it('marks an icon-only button and a full-width one', () => {
  render(<Button icon={<svg />} fullWidth aria-label="Close" />);
  const b = screen.getByRole('button', { name: 'Close' });
  expect(b.hasAttribute('data-icon-only')).toBe(true);
  expect(b.hasAttribute('data-full-width')).toBe(true);
});

it('shows a spinner and reads out the loading text while loading', () => {
  const { container } = render(
    <Button loading loadingText="Saving…">
      Save
    </Button>,
  );
  expect(container.querySelector('.btn__spinner')).not.toBeNull();
  expect(screen.getByText('Saving…').className).toBe('sr-only');
  expect(container.querySelector('.btn__label')?.hasAttribute('data-loading')).toBe(true);
  expect(screen.getByRole('button').hasAttribute('data-pending')).toBe(true);
});

it('keeps the title and passes a ref to the button', () => {
  let node: HTMLButtonElement | null = null;
  render(
    <Button title="Tip" ref={(n) => void (node = n)}>
      Go
    </Button>,
  );
  expect(screen.getByRole('button').getAttribute('title')).toBe('Tip');
  expect(node).toBe(screen.getByRole('button'));
});
