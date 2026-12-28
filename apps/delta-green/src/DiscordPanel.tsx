import { DiscordWebhook, useDiscordWebhook } from '@dice-jar/discord-bot/browser';
import { Win } from './ui/Win';
import { app } from './lib/firebase';

/** Game page panel, collapsed until its title is clicked. The title shows CONNECTED when a webhook is set. */
export function DiscordPanel({ gameId }: { gameId: string }) {
  const webhook = useDiscordWebhook(app, 'us-central1', gameId);
  const connected = webhook.status?.connected;
  return (
    <Win title="DISCORD" collapsible right={connected && <span className="badge-ok">CONNECTED</span>}>
      <DiscordWebhook webhook={webhook} />
    </Win>
  );
}
