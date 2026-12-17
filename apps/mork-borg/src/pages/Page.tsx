import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { DiceJarFooter, SkipLink, useFocusMain, useSiteTitle } from '@dice-jar/browser';
import { SITE } from '@/lib/site';
import lockup from '@/ui/lockup-dark.svg';

/** Skip link, header, <main> and footer shared by every page. The home page leaves out the header: its hero carries the wordmark. */
export const Page = ({ title, masthead = true, children }: { title?: string | undefined; masthead?: boolean; children: ReactNode }) => {
  useSiteTitle(SITE, title);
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
      <DiceJarFooter creditClassName="dim small">
        <p className="dim small">
          Corpseroll is an independent production by{' '}
          <a href="https://iamgarrett.com" rel="noopener noreferrer" target="_blank">
            J. Garrett Vorbeck
          </a>{' '}
          and is not affiliated with Ockult Örtmästare Games or Stockholm Kartell. It is published under the MÖRK BORG Third Party License.
          MÖRK BORG is copyright Ockult Örtmästare Games and Stockholm Kartell.
        </p>
      </DiceJarFooter>
    </>
  );
};

/** A page holding one box: errors, "not found" and the like. */
export const Notice = ({ page, title, children }: { page?: string; title: string; children: ReactNode }) => (
  <Page title={page}>
    <h1 className="page-title">{title}</h1>
    {children}
  </Page>
);
