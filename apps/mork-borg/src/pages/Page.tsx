import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { DiceJarCredit, SkipLink, useFocusMain } from '@dice-jar/browser';
import { useSiteTitle } from '@/lib/useSiteTitle';
import lockup from '@/ui/lockup-dark.svg';

/** Skip link, header, <main> and footer shared by every page. The home page leaves out the header: its hero carries the wordmark. */
export const Page = ({ title, masthead = true, children }: { title?: string | undefined; masthead?: boolean; children: ReactNode }) => {
  useSiteTitle(title);
  useFocusMain();
  return (
    <>
      <SkipLink className="skip" />
      {masthead && (
        <header className="masthead">
          <Link to="/" className="wordmark">
            <img src={lockup} width="609" height="160" alt="Corpseroll" />
          </Link>
        </header>
      )}
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <footer>
        <p className="dim small">
          Corpseroll is an independent production by{' '}
          <a href="https://iamgarrett.com" rel="noopener noreferrer" target="_blank">
            J. Garrett Vorbeck
          </a>{' '}
          and is not affiliated with Ockult Örtmästare Games or Stockholm Kartell. It is published under the MÖRK BORG Third Party License.
          MÖRK BORG is copyright Ockult Örtmästare Games and Stockholm Kartell.
        </p>
        <DiceJarCredit className="dim" />
      </footer>
    </>
  );
};

/** A page holding one box: errors, "not found" and the like. */
export const Notice = ({ page, title, children }: { page?: string; title: string; children: ReactNode }) => (
  <Page title={page}>
    <h1 className="cr-page-title">{title}</h1>
    {children}
  </Page>
);
