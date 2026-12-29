const YEAR = new Date().getFullYear();

/** The credits that the license of the game asks for. */
export const Legal = () => (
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
);
