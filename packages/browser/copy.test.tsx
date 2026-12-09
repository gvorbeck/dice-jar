// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CopyButton } from './copy';

afterEach(cleanup);

it('copies the text read at click time, says so, and is a Button', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.assign(navigator, { clipboard: { writeText } });
  let text = 'a';
  render(<CopyButton variant="ghost" text={() => text} label="Copy it" />);
  const button = screen.getByRole('button');
  expect(button.className).toBe('btn');
  expect(button.getAttribute('data-variant')).toBe('ghost');
  text = 'b';
  fireEvent.click(button);
  expect(await screen.findByText('Link copied ✓')).toBeTruthy();
  expect(writeText).toHaveBeenCalledWith('b');
  expect(screen.getByRole('status').textContent).toBe('Copied');
});
