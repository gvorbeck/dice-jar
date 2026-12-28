import { useParams } from 'react-router-dom';
import { Hint } from '@dice-jar/browser';
import { DiscordWebhook, useDiscordWebhook } from '@dice-jar/discord-bot/browser';
import { app } from '@/lib/firebase';

/** The webhook that posts the rolls of the game. Its URL never comes back from the server. */
export default function Discord() {
  const { gameId = '' } = useParams();
  return (
    <>
      <DiscordWebhook webhook={useDiscordWebhook(app, 'us-central1', gameId)} />
      <Hint>A connected webhook still gets every roll after the game gets a password.</Hint>
    </>
  );
}
