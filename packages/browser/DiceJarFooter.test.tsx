// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { DiceJarFooter } from './DiceJarFooter';

afterEach(cleanup);

it('links Dice Jar to dicejar.games', () => {
  render(<DiceJarFooter linkClassName="l" />);
  expect(screen.getByText(/Another app pulled from the/)).toBeTruthy();
  const link = screen.getByRole('link', { name: 'Dice Jar' });
  expect(link.getAttribute('href')).toBe('https://dicejar.games');
  expect(link.className).toBe('l');
});

it('puts the app text after the Dice Jar line, inside one footer', () => {
  render(
    <DiceJarFooter className="f" creditClassName="c">
      <p>Legal text</p>
    </DiceJarFooter>,
  );
  const footer = screen.getByRole('contentinfo');
  expect(footer.className).toBe('f');
  expect(footer.children[0]?.className).toBe('c');
  expect(footer.children[1]?.textContent).toBe('Legal text');
});

it('links the shared privacy page on dicejar.games', () => {
  render(<DiceJarFooter linkClassName="l" />);
  const link = screen.getByRole('link', { name: 'Privacy' });
  expect(link.getAttribute('href')).toBe('https://dicejar.games/privacy');
  expect(link.className).toBe('l');
});

it('links the shared terms page on dicejar.games', () => {
  render(<DiceJarFooter linkClassName="l" />);
  const link = screen.getByRole('link', { name: 'Terms' });
  expect(link.getAttribute('href')).toBe('https://dicejar.games/terms');
  expect(link.className).toBe('l');
});

it('links the Dice Jar Bluesky profile and the GitHub repo', () => {
  render(<DiceJarFooter linkClassName="l" />);
  const bluesky = screen.getByRole('link', { name: 'Bluesky' });
  expect(bluesky.getAttribute('href')).toBe('https://bsky.app/profile/dicejar.games');
  expect(bluesky.className).toBe('l');
  const github = screen.getByRole('link', { name: 'GitHub' });
  expect(github.getAttribute('href')).toBe('https://github.com/gvorbeck/dice-jar');
  expect(github.className).toBe('l');
});

it('ends the row with the premium link to the premium section on dicejar.games', () => {
  render(<DiceJarFooter creditClassName="c" linkClassName="l" />);
  const links = screen.getAllByRole('link');
  const support = links.at(-1)!;
  expect(support.textContent).toBe('Subscribe to premium');
  expect(support.getAttribute('href')).toBe('https://dicejar.games/#premium');
  expect(support.className).toBe('l');
});
