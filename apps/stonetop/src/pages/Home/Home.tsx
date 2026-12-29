import { useState, useCallback, useId } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSiteTitle, Button, Field } from '@dice-jar/browser';
import { SITE } from '@/lib/site';
import { PageLayout } from '@/ui/PageLayout/PageLayout';
import { createGame, createGameWithId } from '@/lib/game';
import { gameUrl, isOpenableId, slugifyGameId, withRandomEnding } from '@dice-jar/game-id';
import { useJoinIdCheck } from '@/lib/useJoinIdCheck';
import { Heading, Icon, RuleDivider, Stack, Text } from '@/ui';

const JOIN_STATUS_MESSAGES = {
  idle: '',
  checking: 'Checking…',
  found: 'Game found ✓',
  notfound: 'No game found with that ID.',
  error: 'Could not check that ID. Please try again.',
} as const;

export const Home = () => {
  const navigate = useNavigate();
  const customIdHintId = useId();
  const joinHintId = useId();

  const [joinId, setJoinId] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [customIdRaw, setCustomIdRaw] = useState('');

  const slug = slugifyGameId(customIdRaw);
  const tooShort = !!customIdRaw.trim() && !isOpenableId(slug);
  const { status: joinStatus } = useJoinIdCheck(joinId);

  const handleCreate = useCallback(
    async (e?: React.FormEvent) => {
      e?.preventDefault();
      setCreating(true);
      setCreateError('');
      try {
        // A typed name gets a random ending, so that the game cannot be found by guessing it.
        const id = slug ? withRandomEnding(slug) : await createGame();
        if (slug) await createGameWithId(id);
        navigate(gameUrl(id), { state: { isNew: true } });
      } catch {
        setCreateError('Failed to create game. Please try again.');
      } finally {
        setCreating(false);
      }
    },
    [navigate, slug],
  );

  const handleCustomIdChange = useCallback((value: string) => {
    setCustomIdRaw(value);
    setCreateError('');
  }, []);

  // The Join button is enabled only once the live check confirms the game
  // exists, so submit can trust joinStatus and navigate without re-checking.
  const handleJoin = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (joinStatus === 'found') navigate(gameUrl(joinId.trim()));
    },
    [joinId, joinStatus, navigate],
  );

  const handleJoinIdChange = useCallback((value: string) => {
    setJoinId(value);
  }, []);

  const isCreateDisabled = creating || tooShort;

  const isJoinDisabled = joinStatus !== 'found';

  useSiteTitle(SITE);

  return (
    <PageLayout simple>
      <div className="home-page">
        <div className="home-hero">
          <div className="home-logo__wrap">
            <Icon logoIcon="stonetop" className="home-logo" />
            <div className="home-hero__text">
              <Text className="home-eyebrow">Party Tracker</Text>
              <Heading as="h1" size="xl" className="home-wordmark">
                Hearthfire
              </Heading>
            </div>
          </div>
          <RuleDivider className="home-rule" />
          <Text className="home-subtitle">For the Stonetop TTRPG by Jeremy Strandberg</Text>
        </div>

        <div className="home-cards">
          <div className="home-card">
            <Heading as="h2" size="label">
              New Game
            </Heading>
            <form onSubmit={handleCreate} className="home-card__body">
              <Text color="muted" size="xs">
                Start a new session. Leave the name blank for a generated ID, or choose one your group will remember.
              </Text>
              <Stack gap={2}>
                <Field
                  id="custom-game-id"
                  label="Custom game name (optional)"
                  placeholder="e.g. tuesdays-at-the-hearth"
                  value={customIdRaw}
                  onChange={handleCustomIdChange}
                  aria-describedby={customIdRaw.trim() ? customIdHintId : undefined}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                />
                <div id={customIdHintId} aria-live="polite" aria-atomic="true">
                  {!!customIdRaw.trim() && (
                    <>
                      {!tooShort && <Text as="span" className="home-id-slug-preview">{`hearthfire.camp/g/**${slug}-····**`}</Text>}
                      <Text as="span" size="xs" className="home-id-hint" data-status={tooShort ? 'taken' : undefined}>
                        {tooShort ? 'Use at least 3 letters or numbers.' : 'A short random ending is added, so the game is hard to guess.'}
                      </Text>
                    </>
                  )}
                </div>
              </Stack>
              <Button variant="primary" type="submit" disabled={isCreateDisabled} size="lg" fullWidth>
                {creating ? 'Creating…' : 'Create Game'}
              </Button>
              {createError && (
                <Text color="muted" size="xs" role="alert">
                  {createError}
                </Text>
              )}
            </form>
          </div>

          <div className="home-card">
            <Heading as="h2" size="label">
              Join Game
            </Heading>
            <form onSubmit={handleJoin} className="home-card__body">
              <Stack gap={2}>
                <Field
                  id="join-id"
                  label="Game ID"
                  placeholder="Paste your ID"
                  value={joinId}
                  onChange={handleJoinIdChange}
                  aria-describedby={joinStatus !== 'idle' ? joinHintId : undefined}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                />
                <div id={joinHintId} aria-live="polite" aria-atomic="true">
                  {joinStatus !== 'idle' && (
                    <Text
                      as="span"
                      size="xs"
                      className="home-id-hint"
                      data-status={joinStatus === 'found' ? 'available' : joinStatus === 'checking' ? 'checking' : 'taken'}
                    >
                      {JOIN_STATUS_MESSAGES[joinStatus]}
                    </Text>
                  )}
                </div>
              </Stack>
              <Button type="submit" variant="secondary" size="lg" fullWidth disabled={isJoinDisabled}>
                Join
              </Button>
            </form>
          </div>
        </div>
      </div>
    </PageLayout>
  );
};
