import { DiscordWebhook, useDiscordWebhook } from '@dice-jar/discord-bot/browser';
import { REGION } from '@dice-jar/supporter/server';
import { Block } from './Block';
import { app } from './firebase';

/** Connects a channel of Discord, for a game with a bot. */
export default function DiscordTool({ gameId }: { gameId: string }) {
  const webhook = useDiscordWebhook(app, REGION, gameId);
  return (
    <Block id="discord" title="Discord">
      <DiscordWebhook webhook={webhook} />
    </Block>
  );
}
