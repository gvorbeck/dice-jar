// The game page's Discord panel: connect a webhook so the game's rolls post to a channel. The URL never comes back from the server.
import { useState, type FormEvent } from 'react';
import { Button, ErrorNote, Field, useLoad, useRun } from '@dice-jar/browser';
import type { FirebaseApp } from 'firebase/app';

export interface DiscordStatus {
  connected: boolean;
  name: string;
}

/** The `discordWebhook` Function (packages/discord-bot/webhook.ts). No `url`: status. `''`: disconnect. The SDK loads on first use. */
async function ask(app: FirebaseApp, region: string, gameId: string, url?: string) {
  const { getFunctions, httpsCallable } = await import('firebase/functions');
  const call = httpsCallable<{ gameId: string; url?: string }, DiscordStatus>(getFunctions(app, region), 'discordWebhook');
  return (await call(url === undefined ? { gameId } : { gameId, url })).data;
}

/** The Function's own message for errors it raises on purpose; a general one for anything else. */
const errorText = (e: unknown) => {
  const code = (e as { code?: string })?.code ?? '';
  return /invalid-argument|failed-precondition|permission-denied|unavailable|not-found/.test(code) && e instanceof Error
    ? e.message
    : 'Something went wrong. Check your connection and try again.';
};

/** The game's connection, for the panel and for a mark on its title. `status` is undefined while it is checked. */
export function useDiscordWebhook(app: FirebaseApp, region: string, gameId: string) {
  const loaded = useLoad(gameId, (g) => ask(app, region, g));
  const [saved, setSaved] = useState<{ gameId: string; status: DiscordStatus } | null>(null);
  const [note, setNote] = useState('');
  const { busy, err, run } = useRun(errorText);
  const save = (url: string) =>
    run(async () => {
      setNote('');
      const status = await ask(app, region, gameId, url);
      setSaved({ gameId, status });
      setNote(status.connected ? 'Connected. Check the channel for a test message.' : 'Disconnected. Rolls no longer post to Discord.');
    });
  return { status: saved?.gameId === gameId ? saved.status : loaded.data, failed: !!loaded.error, note, busy, err, save };
}

/**
 * The panel's contents. It has no box or title: the app puts it in the same box as its other sections.
 * Headless: `.discord-webhook` with `.discord-webhook__status`, `.discord-webhook__form`, `.discord-webhook__url` (a `Field`),
 * `.discord-webhook__submit` and `.discord-webhook__disconnect` (`Button`s), `.discord-webhook__hint` and `.discord-webhook__note`.
 */
export function DiscordWebhook({ webhook }: { webhook: ReturnType<typeof useDiscordWebhook> }) {
  const { status, failed, note, busy, err, save } = webhook;
  const [url, setUrl] = useState('');
  const connected = status?.connected;
  const disconnect = () => save('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (url.trim() && (await save(url.trim()))) setUrl('');
  };
  return (
    <div className="discord-webhook">
      {status ? (
        <>
          <p className="discord-webhook__status">
            {connected ? (
              <>
                Rolls post to Discord as <b>{status.name || 'your webhook'}</b>.
              </>
            ) : (
              "Post this game's rolls to a Discord channel."
            )}
          </p>
          {connected && (
            <Button className="discord-webhook__disconnect" onPress={disconnect} disabled={busy}>
              Disconnect
            </Button>
          )}
          <form className="discord-webhook__form" onSubmit={submit}>
            <Field
              className="discord-webhook__url"
              label={connected ? 'New webhook URL' : 'Webhook URL'}
              value={url}
              onChange={setUrl}
              inputMode="url"
              autoComplete="off"
              spellCheck="false"
              disabled={busy}
            />
            <Button type="submit" className="discord-webhook__submit" disabled={busy || !url.trim()}>
              {busy ? 'Checking…' : 'Connect'}
            </Button>
          </form>
        </>
      ) : (
        <p className="discord-webhook__status" role="status" data-warn={failed || undefined}>
          {failed ? "Couldn't check the Discord connection. Reload to retry." : 'Checking…'}
        </p>
      )}
      <p className="discord-webhook__hint">
        In Discord: channel settings → Integrations → Webhooks → New Webhook → Copy Webhook URL. It's stored on the server and never shown
        here again. Anyone who can open the game can change it.
      </p>
      <p className="discord-webhook__note" role="status" data-ok>
        {note}
      </p>
      <ErrorNote>{err}</ErrorNote>
    </div>
  );
}
