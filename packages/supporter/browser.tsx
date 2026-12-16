import { useEffect, useState, type FormEvent } from 'react';
import type { FirebaseApp } from 'firebase/app';
import { Button, ErrorNote, Field, useRun } from '@dice-jar/browser';
import { REGION } from './server';

type Name = 'supporterActivate' | 'supporterRevoke' | 'supporterRefresh';

const CHECKOUT_URL = 'https://buy.polar.sh/polar_cl_gUq4HCkKz8z5PBQPv5ePx3St1KHAHBoc9UOPL2yqaUS';
const PORTAL_URL = 'https://polar.sh/dice-jar/portal';

// The Functions SDK loads on first use, so a game page that never calls a Function stays small.
// shortcut: the emulator scripts start no Functions emulator, so these calls fail locally; add one if the section needs local tests.
async function call(app: FirebaseApp, name: Name, data: { gameId: string; key?: string }) {
  const { getFunctions, httpsCallable } = await import('firebase/functions');
  await httpsCallable(getFunctions(app, REGION), name)(data);
}

/** The Function's own message for a refusal it raises on purpose (server.ts); a general one for anything else. */
const errorText = (e: unknown) =>
  /functions\/(invalid-argument|not-found|already-exists|unavailable)$/.test((e as { code?: string })?.code ?? '') && e instanceof Error
    ? e.message
    : 'Something went wrong. Check your connection and try again.';

/**
 * Whether the game has premium now. The game page calls it once and passes the answer to SupporterSection and to each premium feature. `until` comes live from the game document.
 * When it passes, the page asks the server once to renew it: the date is a one-day lease that only the server can move.
 */
export function usePremium(app: FirebaseApp, gameId: string, until: number | null) {
  const [opened] = useState(Date.now);
  const [passed, setPassed] = useState<number | null>(null); // the last date seen to pass
  useEffect(() => {
    if (until === null) return undefined;
    const expire = () => {
      setPassed(until);
      // A failed renewal leaves premium off until the page loads again; a renewed date arrives through the game document.
      call(app, 'supporterRefresh', { gameId }).catch(() => {});
    };
    const wait = until - Date.now();
    if (wait <= 0) {
      expire();
      return undefined;
    }
    // shortcut: setTimeout waits at most about 24 days, so a page open that long turns a longer premium off early; check the date again when the timer fires if a lease ever runs that long.
    const t = setTimeout(expire, Math.min(wait, 2 ** 31 - 1));
    return () => clearTimeout(t);
  }, [app, gameId, until]);
  return until !== null && until > opened && passed !== until;
}

/**
 * The premium section of a game page: a supporter code turns premium on for the whole game, and the same code revokes it.
 * Headless: `.supporter` (a form, `data-active` while premium is on), `.supporter__status`, `.supporter__code` (a `Field`),
 * `.supporter__submit` (a `Button`) and `.supporter__links` (Polar's checkout while premium is off, and its customer page). The app styles them and gives the section its heading.
 */
export function SupporterSection({ app, gameId, premium: on }: { app: FirebaseApp; gameId: string; premium: boolean }) {
  const [code, setCode] = useState('');
  const { busy, err, run } = useRun(errorText);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await call(app, on ? 'supporterRevoke' : 'supporterActivate', { gameId, key: code });
      setCode(''); // the code is never shown again
    });
  };
  return (
    <form className="supporter" data-active={on || undefined} onSubmit={submit}>
      <p className="supporter__status">
        {on
          ? 'Premium is on for everyone in this game. To revoke it, type the code again. The subscription stays active.'
          : 'Premium is off. A supporter code turns on game backups and printable sheets for everyone in this game.'}
      </p>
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
  );
}

/** The subscribe link for a page footer: Polar's checkout, in a new tab. */
export const SupportLink = ({ className }: { className: string }) => (
  <a className={className} href={CHECKOUT_URL} target="_blank" rel="noopener noreferrer">
    Support Dice Jar
  </a>
);
