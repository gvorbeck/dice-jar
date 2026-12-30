import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { DiceJarFooter, SkipLink, useFocusMain, useSiteTitle } from '@dice-jar/browser';
import { useGameFile } from './context';

/** Stands before the content of the page, so a section that the link names takes the focus after it. */
const FocusMain = () => (useFocusMain(), null);

/**
 * Skip link, header, `<main>` and footer of every page. `page` and `record` are hooks for the stylesheet. `title` goes in the browser tab.
 * `status` is the text beside the name: the game ID, and what the saves do.
 */
export const Frame = ({
  page,
  record,
  title,
  status,
  children,
}: {
  page: 'home' | 'game' | 'record' | 'notice';
  record?: string;
  title?: string | undefined;
  status?: ReactNode;
  children: ReactNode;
}) => {
  const {
    game: { site, legal: Legal, header: Header },
    home,
  } = useGameFile();
  useSiteTitle({ ...site, home }, title);
  return (
    <>
      <SkipLink className="skip-link" />
      <header className="header">
        <Link className="header__home" to="/">
          {site.name}
        </Link>
        {status && <div className="header__status">{status}</div>}
        {Header && <Header />}
      </header>
      <main className="page" id="main" tabIndex={-1} data-page={page} data-record={record}>
        <FocusMain />
        {children}
      </main>
      <DiceJarFooter className="footer">
        <Legal />
      </DiceJarFooter>
    </>
  );
};

/** A page with one message: an error, "not found" and the like. `tab` goes in the browser tab. Default: the title. */
export const Notice = ({ title, tab = title, children }: { tab?: string; title: string; children: ReactNode }) => (
  <Frame page="notice" title={tab}>
    <h1 className="page__title">{title}</h1>
    {children}
  </Frame>
);
