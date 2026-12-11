import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { DiceJarFooter, SkipLink, useFocusMain } from '@dice-jar/browser';
import { usePaused } from '@/lib/backdrop';
import { useSiteTitle } from '@/lib/useSiteTitle';
import { Backdrop } from '@/ui/Backdrop';
import { Icon } from '@/ui/Icon';

/** Skip link, header bar, <main> and footer shared by every page. `status` is the dim text on the right of the header bar. */
export const Page = ({
  title,
  status,
  narrow,
  children,
}: {
  title?: string | undefined;
  status?: ReactNode;
  narrow?: boolean;
  children: ReactNode;
}) => {
  useSiteTitle(title);
  useFocusMain();
  const [paused, togglePaused] = usePaused();
  return (
    <div className="page" data-narrow={narrow || undefined}>
      <Backdrop kind="space" paused={paused} />
      <SkipLink className="skip" />
      <header className="topbar">
        <Link to="/" className="topbar__home">
          <Icon name="logo" size={32} className="topbar__logo" />
          FLATLINE
        </Link>
        <div className="topbar__status">
          {status}
          <button className="btn" onClick={togglePaused}>
            BACKGROUND: {paused ? 'PAUSED' : 'MOVING'}
          </button>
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
