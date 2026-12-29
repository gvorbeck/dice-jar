import { Button } from '@dice-jar/browser';
import { useColorScheme } from '@/lib/useColorScheme';

const YEAR = new Date().getFullYear();

/** The credits that the license of the game asks for, and the switch between dark and light: the footer is on every page. */
export function Legal() {
  const { scheme, toggle } = useColorScheme();
  return (
    <>
      <p className="legal">
        Stonetop is written by Jeremy Strandberg and published by Lampblack &amp; Brimstone. Text released under CC BY-SA 4.0. Some concepts
        derived from Dungeon World by Sage LaTorra &amp; Adam Koebel (CC BY). Logo icon commissioned from{' '}
        <a href="https://www.macteg.com/" target="_blank" rel="noreferrer">
          Macteg
        </a>
        .&nbsp;&copy; {YEAR}{' '}
        <a href="https://iamgarrett.com" target="_blank" rel="noreferrer">
          J. Garrett Vorbeck
        </a>
      </p>
      <Button onPress={toggle}>Switch to {scheme === 'light' ? 'dark' : 'light'} mode</Button>
    </>
  );
}
