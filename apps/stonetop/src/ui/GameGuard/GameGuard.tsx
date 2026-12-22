import { Link } from 'react-router-dom';
import { useSlow, useSiteTitle } from '@dice-jar/browser';
import { SITE } from '@/lib/site';
import { Heading, Text, Spinner } from '@/ui';
import { LockedGame } from '@dice-jar/supporter';
import { app } from '@/lib/firebase';
import type { GameSession } from '@/model';

interface Props {
  gameId: string;
  locked: boolean;
  loading: boolean;
  error: string | null;
  game: GameSession | null;
  loadingText?: string;
  notFoundMessage?: string;
  errorBackTo?: string;
  errorBackLabel?: string;
  children: (game: GameSession) => React.ReactNode;
}

// Mounted only while there is no game, so it never overwrites the title the content sets once a game exists.
const PageTitle = ({ title }: { title: string }) => {
  useSiteTitle(SITE, title);
  return null;
};

// Mounted only while loading, so the wait is counted from then.
const StillTrying = () =>
  useSlow('') && (
    <Text color="muted" role="alert">
      Still trying to reach the game. Check your connection.
    </Text>
  );

export const GameGuard = ({
  gameId,
  locked,
  loading,
  error,
  game,
  loadingText = 'Loading…',
  notFoundMessage,
  errorBackTo = '/',
  errorBackLabel = 'Back to Home',
  children,
}: Props) => {
  if (locked) {
    return (
      <main className="game-guard-centered">
        <PageTitle title="Locked game" />
        <Heading as="h1" size="md">
          Locked game
        </Heading>
        <LockedGame app={app} gameId={gameId} />
      </main>
    );
  }

  if (loading) {
    return (
      <main className="game-guard-centered" aria-live="polite" aria-busy={true}>
        <Spinner label={loadingText} />
        <StillTrying />
      </main>
    );
  }

  if (error) {
    return (
      <main className="game-guard-centered">
        <PageTitle title="Something went wrong" />
        <Heading as="h1" size="md">
          Something went wrong
        </Heading>
        <Text color="muted">{error}</Text>
        <Link to={errorBackTo} className="btn" data-variant="secondary" data-size="md">
          {errorBackLabel}
        </Link>
      </main>
    );
  }

  if (!game) {
    return (
      <main className="game-guard-centered">
        <PageTitle title="Game not found" />
        <Heading as="h1" size="md">
          Game not found
        </Heading>
        {notFoundMessage && <Text color="muted">{notFoundMessage}</Text>}
        <Link to="/" className="btn" data-variant="secondary" data-size="md">
          Back to Home
        </Link>
      </main>
    );
  }

  return <>{children(game)}</>;
};
