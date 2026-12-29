import { useState, useRef, useEffect, useCallback, useId } from 'react';
import { Link } from 'react-router-dom';
import { useCopy } from '@dice-jar/browser';
import { Heading, Input, Text, RuleDivider, Icon } from '@/ui';
import { useToast, Button, Tooltip } from '@dice-jar/browser';
import { PageNav } from './PageNav';
import { ThemeToggle } from './ThemeToggle';
import type { GameNav } from './gameNav';
import { SiteBanner } from '@/ui/SiteBanner/SiteBanner';
import { SITE_BANNER } from '@/lib/siteBanner';
import { NAME_MAX_LENGTH } from '@/lib/constants';

/*
 * PageHeader — the semantic <header> landmark at the top of every page.
 * It contains up to three visual layers, rendered top to bottom:
 *
 *   1. SiteBanner — a site-wide notification strip (e.g. "Under Construction").
 *                   Optional — only rendered when there is something to say.
 *                   Always shown regardless of simple mode, because it carries
 *                   important information every visitor needs to see.
 *
 *   2. TopBar     — the "Hearthfire" wordmark strip. Identifies the app on
 *                   every full page. Not shown in simple mode (Home, NotFound)
 *                   where the page has its own hero treatment.
 *
 *   3. Page identity — page switcher, page title (optionally inline-editable),
 *                   optional subtitle, game ID with copy button, and a decorative
 *                   rule divider. Only shown in full mode.
 *
 * Props come in two shapes (TypeScript discriminated union):
 *
 *   simple={true}  — Home and NotFound. Renders SiteBanner only.
 *                    No wordmark, no switcher, no title, no game ID.
 *
 *   simple={false} (default) — All inner pages. Renders all three layers.
 *                    Title is read-only unless onSaveTitle + titleLabel are
 *                    provided, in which case an inline edit button appears.
 */

type SimpleProps = {
  simple: true;
};

type FullProps = {
  simple?: false | undefined;
  title: string;
  subtitle?: string | undefined;
  icon?: React.ReactElement<SVGSVGElement> | undefined;
  gameId: string;
  nav?: GameNav | undefined;
  // Page-specific controls rendered alongside the game ID. A slot rather than a
  // flag so PageHeader stays generic: only the page that owns a control passes
  // one, and no gating is needed to keep it off the pages that don't.
  // Shown after the title, outside the edit button: the premium mark.
  titleMark?: React.ReactNode | undefined;
  actions?: React.ReactNode | undefined;
} & ({ onSaveTitle: (value: string) => Promise<void>; titleLabel: string } | { onSaveTitle?: never; titleLabel?: never });

type Props = SimpleProps | FullProps;

export const PageHeader = (props: Props) => {
  const { simple } = props;

  /*
   * All the editing/copy state below is only used in full mode.
   * Hooks must always be called unconditionally in React, so we declare
   * them here even though simple mode never touches them.
   */
  const { addToast } = useToast();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [copyState, copy] = useCopy();
  const copied = copyState === 'ok';
  const inputRef = useRef<HTMLInputElement>(null);
  const editBtnRef = useRef<HTMLButtonElement>(null);
  // Set just before a keyboard-driven commit/cancel so the focus-return in `commit` only fires
  // for Enter, not for a blur caused by clicking or tabbing to another element — otherwise we'd
  // steal focus from wherever the user was headed.
  const committingViaKeyboardRef = useRef(false);
  const navDropdownId = useId();

  useEffect(() => {
    if (editing) {
      inputRef.current?.select();
    } else if (committingViaKeyboardRef.current) {
      committingViaKeyboardRef.current = false;
      editBtnRef.current?.focus();
    }
  }, [editing]);

  const startEditing = useCallback(() => {
    if (simple) return;
    setValue((props as FullProps).title);
    setEditing(true);
  }, [simple, props]);

  const commit = useCallback(async () => {
    if (simple) return;
    const fullProps = props as FullProps;
    const trimmed = value.trim();
    try {
      if (trimmed && trimmed !== fullProps.title) await fullProps.onSaveTitle?.(trimmed);
    } catch {
      addToast('Failed to save game name. Try again.', 'error');
    } finally {
      setEditing(false);
    }
  }, [simple, props, value, addToast]);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => setValue(e.target.value), []);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        committingViaKeyboardRef.current = true;
        commit();
      }
      if (e.key === 'Escape') {
        committingViaKeyboardRef.current = true;
        setEditing(false);
      }
    },
    [commit],
  );

  const copyGameId = () => {
    if (!simple) void copy((props as FullProps).gameId).then((ok) => ok || addToast('Failed to copy game ID.', 'error'));
  };

  const copyLabel = copied ? 'Copied!' : 'Copy game ID';

  /*
   * Page identity block — only built in full mode, kept as a variable
   * so the JSX below stays readable without an IIFE.
   */
  let pageIdentity: React.ReactNode = null;
  if (!simple) {
    const { title, titleMark, subtitle, icon, gameId, nav, actions } = props as FullProps;
    const onSaveTitle = (props as FullProps).onSaveTitle;
    const titleLabel = (props as FullProps).titleLabel;

    pageIdentity = (
      <div className="page-header__body">
        {nav && (
          <div className="page-header__nav-row">
            <PageNav nav={nav} dropdownId={navDropdownId} />
          </div>
        )}
        <div className="row gap-3">
          {icon && (
            <span className="page-header__title-icon" aria-hidden="true">
              {icon}
            </span>
          )}
          {onSaveTitle && editing ? (
            <Input
              ref={inputRef as React.Ref<HTMLInputElement>}
              className="page-header__title-input field-focus-visible"
              value={value}
              onChange={handleChange}
              onBlur={commit}
              onKeyDown={handleKeyDown}
              aria-label={titleLabel}
              maxLength={NAME_MAX_LENGTH}
            />
          ) : (
            <>
              <Heading as="h2" size="xl">
                {title}
                {titleMark}
              </Heading>
              {onSaveTitle && (
                <Tooltip content="Edit name" side="top">
                  <Button
                    ref={editBtnRef}
                    variant="ghost"
                    icon={<Icon name="pencil" size="small" />}
                    size="sm"
                    className="page-header__edit-btn field-focus-visible"
                    onPress={startEditing}
                    aria-label={titleLabel!}
                  />
                </Tooltip>
              )}
            </>
          )}
        </div>
        {subtitle && (
          <Text color="muted" size="xs" className="mt-1">
            {subtitle}
          </Text>
        )}
        <div className="page-header__game-id">
          <Text color="muted" size="xs">
            Game ID:{' '}
            <Text as="span" color="accent" size="xs">
              {gameId}
            </Text>
          </Text>
          <Tooltip content={copyLabel} side="top">
            <Button
              variant="ghost"
              icon={<Icon name={copied ? 'check' : 'copy'} size="small" />}
              size="sm"
              className="page-header__copy-btn field-focus-visible"
              onPress={copyGameId}
              aria-label={copyLabel}
            />
          </Tooltip>
          {actions && <div className="page-header__actions">{actions}</div>}
        </div>
        <RuleDivider className="mt-6" />
      </div>
    );
  }

  return (
    /*
     * <header> is the correct semantic landmark here — it wraps the entire
     * top-of-page identity block, not just the wordmark strip.
     */
    <header className="page-header">
      {SITE_BANNER && <SiteBanner>{SITE_BANNER}</SiteBanner>}

      {/*
       * TopBar — the "Hearthfire" wordmark strip.
       * Only shown in full mode. Simple pages (Home, NotFound) have their
       * own hero treatment and don't need the wordmark here.
       */}
      {!simple && (
        <div className="page-header__top-bar">
          <Heading as="h1" size="md" className="page-header__wordmark">
            <Link to="/" className="page-header__wordmark-link field-focus-visible">
              Hearthfire
            </Link>
          </Heading>
          <ThemeToggle />
        </div>
      )}

      {/*
       * Page identity — page switcher, title, game ID, rule divider.
       * Only rendered in full mode.
       */}
      {pageIdentity}
    </header>
  );
};
