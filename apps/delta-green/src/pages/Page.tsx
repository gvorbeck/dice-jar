import type { ReactNode } from 'react';
import { DiceJarFooter, useFocusMain, useSiteTitle } from '@dice-jar/browser';
import { SITE } from '@/lib/site';
import { Legal } from '@/custom/Legal';
import { MenuBar } from '@/ui/MenuBar';
import { Win } from '@/ui/Win';

interface PageProps {
  title?: string | undefined;
  /** Replaces the default screen-reader-only <h1> (the title). */
  heading?: ReactNode;
  subtitle?: string | undefined;
  /** The page's own menu bar items, aligned right. */
  actions?: ReactNode;
  /** Status bar items before the legal line. */
  status?: ReactNode;
  /** The page lays out its own column (.shell) instead of the default narrow one. */
  wide?: boolean;
  children: ReactNode;
}

/** A page holding one window: errors, "not found" and the like. */
export const Notice = ({ page, title, children }: { page?: string; title: string; children: ReactNode }) => (
  <Page title={page}>
    <Win title={title}>{children}</Win>
  </Page>
);

/** The status bar at the foot of every page, the live sheet included. */
export const Footer = ({ children }: { children?: ReactNode }) => (
  <DiceJarFooter className="statusbar noprint" creditClassName="legal dim">
    {children}
    <Legal />
  </DiceJarFooter>
);

/** Menu bar, <main> and status bar shared by every page except the live sheet. */
export const Page = ({ title, heading, subtitle, actions, status, wide, children }: PageProps) => {
  useSiteTitle(SITE, title);
  useFocusMain();
  return (
    <>
      <MenuBar subtitle={subtitle}>{actions}</MenuBar>
      <main id="main" tabIndex={-1} className="page" data-wide={wide || undefined}>
        {heading ?? <h1 className="sr-only">{title || 'Agent intake'}</h1>}
        {children}
      </main>
      <Footer>{status}</Footer>
    </>
  );
};
