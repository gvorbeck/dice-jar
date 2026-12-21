import type { ReactNode } from 'react';

interface Props {
  className?: string;
  /** Class for the "Another app pulled from the Dice Jar" line. */
  creditClassName?: string;
  linkClassName?: string;
  /** The app's own legal text, credits and links. They follow the Dice Jar line. */
  children?: ReactNode;
}

/** The footer every game app uses (not the dicejar.games landing page itself): the Dice Jar credit, the shared privacy and terms pages and the Bluesky, GitHub and support links, then the app's own text. */
export const DiceJarFooter = ({ className, creditClassName, linkClassName, children }: Props) => (
  <footer className={className}>
    <span className={creditClassName}>
      Another app pulled from the{' '}
      <a className={linkClassName} href="https://dicejar.games">
        Dice Jar
      </a>{' '}
      ·{' '}
      <a className={linkClassName} href="https://dicejar.games/privacy">
        Privacy
      </a>{' '}
      ·{' '}
      <a className={linkClassName} href="https://dicejar.games/terms">
        Terms
      </a>{' '}
      ·{' '}
      <a className={linkClassName} href="https://bsky.app/profile/dicejar.games">
        Bluesky
      </a>{' '}
      ·{' '}
      <a className={linkClassName} href="https://github.com/gvorbeck/dice-jar">
        GitHub
      </a>{' '}
      ·{' '}
      <a className={linkClassName} href="https://dicejar.games/#premium">
        Subscribe to premium
      </a>
    </span>
    {children}
  </footer>
);
