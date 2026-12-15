import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { DiceJarFooter, SkipLink, useFocusMain, Button, useSiteTitle } from '@dice-jar/browser';
import { usePaused } from '@/lib/backdrop';
import { SITE } from '@/lib/site';
import { Backdrop } from '@/ui/Backdrop';
import { Icon } from '@/ui/Icon';

/** The header bar's status on a crew's pages: the crew, then what its saves are doing, if anything. */
export const crewStatus = (gameId: string, said = '') => `CREW ${gameId}${said && ` · ${said.toUpperCase()}`}`;

/** Skip link, header bar, <main> and footer shared by every page. `status` is the dim text on the right of the header bar. */
export const Page = ({ title, status, children }: { title?: string | undefined; status?: ReactNode; children: ReactNode }) => {
  useSiteTitle(SITE, title);
  useFocusMain();
  const [paused, togglePaused] = usePaused();
  return (
    <div className="page">
      <Backdrop kind="space" paused={paused} />
      <SkipLink className="skip" />
      <header className="topbar">
        <Link to="/" className="topbar__home">
          <Icon name="logo" size={32} className="topbar__logo" />
          FLATLINE
        </Link>
        <div className="topbar__status">
          {status}
          <Button onPress={togglePaused}>BACKGROUND: {paused ? 'PAUSED' : 'MOVING'}</Button>
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <DiceJarFooter className="footer">
        {/* TODO(owner): the license text from Tuesday Knight Games replaces this line once they answer. */}
        <p>
          Mothership is by Tuesday Knight Games. This app is an independent production of{' '}
          <a href="https://iamgarrett.com" rel="noopener noreferrer" target="_blank">
            J. Garrett Vorbeck
          </a>{' '}
          and is not affiliated with Tuesday Knight Games.
        </p>
      </DiceJarFooter>
    </div>
  );
};

/** A page holding one box: errors, "not found" and the like. */
export const Notice = ({ page, title, children }: { page?: string; title: string; children: ReactNode }) => (
  <Page title={page}>
    <h1>{title}</h1>
    {children}
  </Page>
);
