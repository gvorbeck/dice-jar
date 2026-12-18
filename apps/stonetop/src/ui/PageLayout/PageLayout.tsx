import { SkipLink, useFocusMain } from '@dice-jar/browser';
import { PageFooter } from '@/ui/PageFooter/PageFooter';
import { PageHeader } from '@/ui/PageHeader/PageHeader';
import type { GameNav } from '@/ui/PageHeader/gameNav';
import { DiceRoller } from '@/ui/DiceRoller/DiceRoller';
import type { LoggedRoll } from '@/model';

/*
 * PageLayout — the foundational shell that every page is built inside.
 *
 * Think of it like a picture frame: it provides the consistent outer
 * structure so individual pages only need to worry about their own content.
 * Every page gets:
 *
 *   PageHeader   — always rendered. In simple mode it shows only the
 *                  SiteBanner (if one is active). In full mode it also
 *                  shows the wordmark, page switcher, page title, and game ID.
 *
 *   <main>       — the scrollable content area. Page content goes here.
 *
 *   PageFooter   — legal/credit text. Always shown.
 *
 *   DiceRoller   — slide-out tab on the right edge, full mode only, when the
 *                  page passes `diceRoller`.
 *
 * There are two prop shapes:
 *
 *   simple={true}  — Home and NotFound. PageHeader renders SiteBanner only.
 *                    No wordmark, no title, no game ID.
 *
 *   simple={false} (default) — All inner pages (Game, GM Playbook, Steading,
 *                    Character Playbook). PageHeader renders all layers.
 *                    Also pass onSaveTitle + titleLabel to make the title
 *                    inline-editable.
 *
 * TypeScript enforces the two shapes so you can't accidentally pass
 * header props in simple mode or forget them in full mode.
 */

type SimpleProps = {
  simple: true;
  children: React.ReactNode;
};

type FullProps = {
  simple?: false | undefined;
  children: React.ReactNode;
  title: string;
  // Forwarded to PageHeader: shown after the title.
  titleMark?: React.ReactNode | undefined;
  subtitle?: string | undefined;
  icon?: React.ReactElement<SVGSVGElement> | undefined;
  gameId: string;
  nav?: GameNav | undefined;
  // Forwarded to PageHeader's game-ID row — see its `actions` prop.
  actions?: React.ReactNode | undefined;
  // Mounts the slide-out dice roller; its rolls land in the game's shared roll log via `onRoll`.
  diceRoller?: { rollerId: string; rollerName: string; onRoll: (roll: LoggedRoll) => Promise<void> } | undefined;
} & ({ onSaveTitle: (value: string) => Promise<void>; titleLabel: string } | { onSaveTitle?: never; titleLabel?: never });

type Props = SimpleProps | FullProps;

export const PageLayout = (props: Props) => {
  const { simple, children } = props;
  useFocusMain();

  return (
    <>
      <SkipLink className="page-layout-skip field-focus-visible" />
      {/*
       * PageHeader is always rendered — even in simple mode — because the
       * SiteBanner inside it must be visible on every page. The `simple`
       * prop controls how much of the header is shown beyond the banner.
       *
       * We split into two JSX branches here to satisfy TypeScript's
       * discriminated union: PageHeader requires either both onSaveTitle +
       * titleLabel, or neither. A single spread would lose that guarantee.
       */}
      {simple ? (
        <PageHeader simple />
      ) : 'onSaveTitle' in props && props.onSaveTitle !== undefined ? (
        <PageHeader
          title={props.title}
          titleMark={props.titleMark}
          subtitle={props.subtitle}
          icon={props.icon}
          gameId={props.gameId}
          nav={props.nav}
          actions={props.actions}
          onSaveTitle={props.onSaveTitle}
          titleLabel={props.titleLabel!}
        />
      ) : (
        <PageHeader
          title={(props as FullProps).title}
          titleMark={(props as FullProps).titleMark}
          subtitle={(props as FullProps).subtitle}
          icon={(props as FullProps).icon}
          gameId={(props as FullProps).gameId}
          nav={(props as FullProps).nav}
          actions={(props as FullProps).actions}
        />
      )}

      {/*
       * In simple mode, <main> has no padding or max-width — Home and NotFound
       * own their full layout. In full mode, <main> applies the shared
       * content-width constraint and padding used by all inner pages.
       */}
      <main id="main" tabIndex={-1} className={simple ? 'page-layout-main__simple' : 'page-layout-main'}>
        {children}
      </main>

      <PageFooter />

      {!simple && props.diceRoller && <DiceRoller {...props.diceRoller} />}
    </>
  );
};
