import { DiscordWebhook, useDiscordWebhook } from '@dice-jar/discord-bot/browser';
import { REGION } from '@dice-jar/supporter';
import { app } from '@/lib/firebase';
import { TableTitle } from '@/ui/bits';

/** The game page's Discord section, in premium games. */
export function DiscordSection({ gameId }: { gameId: string }) {
  const webhook = useDiscordWebhook(app, REGION, gameId);
  return (
    <section aria-labelledby="discord">
      <TableTitle>
        <span id="discord">DISCORD</span>
      </TableTitle>
      <DiscordWebhook webhook={webhook} />
    </section>
  );
}
