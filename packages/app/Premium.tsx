import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { FirebaseApp } from 'firebase/app';
import { Button as AriaButton, Disclosure, DisclosurePanel } from 'react-aria-components';
import { Button, ErrorNote, Field, useRun } from '@dice-jar/browser';
import { CHECKOUT_URL, PORTAL_URL } from '@dice-jar/supporter/links';
import { REGION } from '@dice-jar/supporter/server';

type Name = 'supporterActivate' | 'supporterRevoke' | 'supporterRefresh' | 'gameLock' | 'gameUnlock' | 'gameLockReset';

// The Functions SDK loads on first use, so a game page that never calls a Function stays small.
// shortcut: the emulator scripts start no Functions emulator, so these calls fail locally; add one if the section needs local tests.
async function call(app: FirebaseApp, name: Name, data: { gameId: string; key?: string; password?: string }) {
  const { getFunctions, httpsCallable } = await import('firebase/functions');
  return (await httpsCallable(getFunctions(app, REGION), name)(data)).data;
}

/** The password Functions know a browser by its anonymous sign-in, made on first use and kept by the browser (auth.ts starts Auth at load). */
async function signIn(app: FirebaseApp) {
  const { getAuth, signInAnonymously } = await import('firebase/auth');
  const auth = getAuth(app);
  await auth.authStateReady();
  if (!auth.currentUser) await signInAnonymously(auth);
}

/** The Function's own message for a refusal it raises on purpose (packages/supporter/server.ts); a general one for anything else. */
const errorText = (e: unknown) =>
  /functions\/(invalid-argument|not-found|already-exists|unavailable|unauthenticated|permission-denied|failed-precondition|resource-exhausted)$/.test(
    (e as { code?: string })?.code ?? '',
  ) && e instanceof Error
    ? e.message
    : 'Something went wrong. Check your connection and try again.';

/** A free game holds this many characters, and premium lifts the limit. A game already past it keeps its characters but adds no more. */
export const FREE_CHARACTERS = 5;
export const FREE_CHARACTERS_NOTE = `A free game holds ${FREE_CHARACTERS} characters. Premium removes the limit.`;

// A device clock a day ahead sees every renewed date as passed, so renewals are spaced out.
const RENEW_GAP = 60 * 60 * 1000;

/**
 * Whether the game has premium now. The game page calls it once and passes the answer to SupporterSection and to each premium feature. `until` comes live from the game document.
 * When it passes, the page asks the server to renew it, at most once an hour: the date is a one-day lease that only the server can move.
 */
export function usePremium(app: FirebaseApp, gameId: string, until: number | null) {
  const [opened] = useState(Date.now);
  const [passed, setPassed] = useState<number | null>(null); // the last date seen to pass
  const asked = useRef({ gameId, at: -Infinity });
  useEffect(() => {
    if (until === null) return undefined;
    let renewal: ReturnType<typeof setTimeout> | undefined;
    const renew = () => {
      asked.current = { gameId, at: Date.now() };
      // A failed renewal leaves premium off until the page loads again; a renewed date arrives through the game document.
      call(app, 'supporterRefresh', { gameId }).catch(() => {});
    };
    const expire = () => {
      setPassed(until);
      const gap = asked.current.gameId === gameId ? asked.current.at + RENEW_GAP - Date.now() : 0;
      if (gap <= 0) renew();
      else renewal = setTimeout(renew, Math.min(gap, RENEW_GAP));
    };
    const wait = until - Date.now();
    // shortcut: setTimeout waits at most about 24 days, so a page open that long turns a longer premium off early; check the date again when the timer fires if a lease ever runs that long.
    const t = wait > 0 ? setTimeout(expire, Math.min(wait, 2 ** 31 - 1)) : undefined;
    if (wait <= 0) expire();
    return () => {
      clearTimeout(t);
      clearTimeout(renewal);
    };
  }, [app, gameId, until]);
  return until !== null && until > opened && passed !== until;
}

/**
 * The premium section of a game page: a supporter code turns premium on for the whole game, and the same code revokes it.
 * A disclosure, open under "Premium" while premium is off, and closed under "Premium: Active" once it is on.
 * Headless: `.supporter` (a section, `data-active` while premium is on), `.supporter__title` (an h2) with `.supporter__toggle` (its button, `aria-expanded`),
 * `.supporter__form`, `.supporter__status`, `.supporter__features` (a list, while premium is off), `.supporter__code` (a `Field`), `.supporter__submit` (a `Button`) and `.supporter__links` (Polar's checkout while premium is off, and its customer page). The app styles them.
 */
/** `features` lists what premium turns on in this app, one item each, as in ["Game backups", "Printable character sheets"]. */
export function SupporterSection({
  app,
  gameId,
  premium: on,
  features,
}: {
  app: FirebaseApp;
  gameId: string;
  premium: boolean;
  features: string[];
}) {
  const id = useId();
  const [code, setCode] = useState('');
  const { busy, err, run } = useRun(errorText);
  const toggle = useRef<HTMLButtonElement>(null);
  // Set before the call: the new premium state can arrive through the game document before the call returns.
  const asked = useRef(false);
  useEffect(() => {
    // The keyed disclosure below starts again, and the button that had focus is gone; the title takes it.
    if (asked.current) toggle.current?.focus();
    asked.current = false;
  }, [on]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    asked.current = true;
    void run(async () => {
      await call(app, on ? 'supporterRevoke' : 'supporterActivate', { gameId, key: code });
      setCode(''); // the code is never shown again
    }).then((ok) => {
      if (!ok) asked.current = false;
    });
  };
  return (
    <section className="supporter" data-active={on || undefined} aria-labelledby={id}>
      {/* The key starts the disclosure again when premium changes, so it closes once premium turns on. */}
      <Disclosure key={String(on)} defaultExpanded={!on}>
        <h2 className="supporter__title" id={id}>
          <AriaButton slot="trigger" className="supporter__toggle" ref={toggle}>
            {on ? 'Premium: Active' : 'Premium'}
          </AriaButton>
        </h2>
        <DisclosurePanel>
          <form className="supporter__form" onSubmit={submit}>
            <p className="supporter__status">
              {on
                ? 'Premium is on for everyone in this game. To revoke it, type the code again. The subscription stays active.'
                : 'Premium is off. A supporter code turns on these features for everyone in this game:'}
            </p>
            {!on && (
              <ul className="supporter__features">
                {features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            )}
            <Field
              className="supporter__code"
              label="Supporter code"
              value={code}
              onChange={setCode}
              max={200}
              required
              autoComplete="off"
              spellCheck={false}
            />
            <Button type="submit" className="supporter__submit" loading={busy}>
              {on ? 'Revoke' : 'Turn on'}
            </Button>
            <ErrorNote>{err}</ErrorNote>
            <p className="supporter__links">
              {!on && (
                <a href={CHECKOUT_URL} target="_blank" rel="noopener noreferrer">
                  Get a supporter code
                </a>
              )}
              {/* Polar's customer page: cancel, or see a lost code again. */}
              <a href={PORTAL_URL} target="_blank" rel="noopener noreferrer">
                Manage subscription
              </a>
            </p>
          </form>
        </DisclosurePanel>
      </Disclosure>
    </section>
  );
}

/**
 * Whether a read failed because the game is locked and this browser has not given its password. The rules refuse nothing else in a game.
 * shortcut: an App Check refusal reads the same and shows the password screen; tell the two apart if App Check ever refuses real players.
 */
export const isLocked = (error: unknown) => (error as { code?: string } | undefined)?.code === 'permission-denied';

/**
 * The password of a premium game: set, change or remove it. Only players who gave it can see or change the game.
 * It has no box or title: the app puts it in the same box as its other sections.
 * Headless: `.game-lock__form` with `.game-lock__status`,
 * `.game-lock__password` (a `Field`), `.game-lock__submit` and `.game-lock__remove` (`Button`s). The app styles them.
 */
export function GameLockSection({ app, gameId, locked }: { app: FirebaseApp; gameId: string; locked: boolean }) {
  const [password, setPassword] = useState('');
  const { busy, err, run } = useRun(errorText);
  const lock = (to: string) =>
    run(async () => {
      await signIn(app);
      await call(app, 'gameLock', { gameId, password: to });
      setPassword('');
    });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void lock(password);
  };
  return (
    <form className="game-lock__form" onSubmit={submit}>
      <p className="game-lock__status">
        {locked ? 'A new password sends out every browser but this one.' : 'With a password, only players who type it can see the game.'}
      </p>
      <Field
        className="game-lock__password"
        label="New password"
        type="password"
        value={password}
        onChange={setPassword}
        max={200}
        required
        autoComplete="new-password"
      />
      <Button type="submit" className="game-lock__submit" loading={busy}>
        {locked ? 'Change password' : 'Set password'}
      </Button>
      {locked && (
        <Button className="game-lock__remove" onPress={() => lock('')} disabled={busy}>
          Remove password
        </Button>
      )}
      <ErrorNote>{err}</ErrorNote>
    </form>
  );
}

/**
 * Shown in place of a locked game, or of a sheet in one: the password lets this browser in, and the supporter code sets a new one.
 * It asks the server once whether premium has ended, which opens the game. An app with no premium sets `ownerReset`: it asks nothing, and
 * only the owner code resets. Each success reloads the page, as the refused reads do not start again.
 * Headless: `.locked-game`, `.locked-game__text`, `.locked-game__form`, `.locked-game__password` (a `Field`), `.locked-game__submit` (a `Button`),
 * `.locked-game__reset` (a disclosure) with `.locked-game__reset-toggle` (its button), `.locked-game__reset-form`, `.locked-game__reset-text`, `.locked-game__code` and
 * `.locked-game__new-password` (`Field`s) and `.locked-game__reset-submit` (a `Button`). The app styles them and gives the page its title.
 */
export function LockedGame({ app, gameId, ownerReset }: { app: FirebaseApp; gameId: string; ownerReset?: boolean }) {
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [fresh, setFresh] = useState('');
  const unlock = useRun(errorText);
  const reset = useRun(errorText);
  useEffect(() => {
    // A refresh that finds premium over opens the game on the server; a failed one leaves the password screen.
    if (ownerReset) return; // no premium, so no Function to ask
    call(app, 'supporterRefresh', { gameId }).then(
      (r) => (r as { until: number | null }).until === null && location.reload(),
      () => {},
    );
  }, [app, gameId, ownerReset]);
  const enter = (e: FormEvent) => {
    e.preventDefault();
    void unlock.run(async () => {
      await signIn(app);
      await call(app, 'gameUnlock', { gameId, password });
      location.reload();
    });
  };
  const replace = (e: FormEvent) => {
    e.preventDefault();
    void reset.run(async () => {
      await signIn(app);
      await call(app, 'gameLockReset', { gameId, key: code, password: fresh });
      location.reload();
    });
  };
  return (
    <div className="locked-game">
      <p className="locked-game__text">This game has a password. Type it to see the game in this browser.</p>
      {/* App Check refuses a read the same way a password does. */}
      <p className="locked-game__text">No password on this game? Then turn off content blockers for this site and reload.</p>
      <form className="locked-game__form" onSubmit={enter}>
        <Field
          className="locked-game__password"
          label="Password"
          type="password"
          value={password}
          onChange={setPassword}
          max={200}
          required
          autoComplete="current-password"
        />
        <Button type="submit" className="locked-game__submit" loading={unlock.busy}>
          Unlock
        </Button>
        <ErrorNote>{unlock.err}</ErrorNote>
      </form>
      <Disclosure className="locked-game__reset">
        <AriaButton slot="trigger" className="locked-game__reset-toggle">
          Forgot the password?
        </AriaButton>
        <DisclosurePanel>
          <form className="locked-game__reset-form" onSubmit={replace}>
            <p className="locked-game__reset-text">
              {ownerReset
                ? 'Only the owner of this site can set a new password, with the owner code.'
                : 'The supporter code that turned on premium for this game sets a new password.'}
            </p>
            <Field
              className="locked-game__code"
              label={ownerReset ? 'Owner code' : 'Supporter code'}
              value={code}
              onChange={setCode}
              max={200}
              required
              autoComplete="off"
              spellCheck={false}
            />
            <Field
              className="locked-game__new-password"
              label="New password"
              type="password"
              value={fresh}
              onChange={setFresh}
              max={200}
              required
              autoComplete="new-password"
            />
            <Button type="submit" className="locked-game__reset-submit" loading={reset.busy}>
              Reset password
            </Button>
            <ErrorNote>{reset.err}</ErrorNote>
          </form>
        </DisclosurePanel>
      </Disclosure>
    </div>
  );
}
