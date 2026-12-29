import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Field, Hint } from '@dice-jar/browser';
import { Block, type HomeProps } from '@dice-jar/app';
import { gameUrl, isOpenableId, slugifyGameId } from '@dice-jar/game-id';

const ID_FIELD = { autoComplete: 'off', autoCapitalize: 'none', spellCheck: false } as const;
const SAID = {
  checking: 'Checking…',
  found: 'Game found ✓',
  missing: 'No game found with that ID.',
  failed: 'Could not check that ID. Please try again.',
};

/** Looks for the game one second after the last key, so that Join opens only a game that exists. */
function useJoinCheck(id: string) {
  const [answer, setAnswer] = useState<{ id: string; state: keyof typeof SAID }>();
  useEffect(() => {
    if (!id) return;
    let old = false;
    const timer = setTimeout(async () => {
      const state = await import('@/lib/gameV2')
        .then((m) => m.gameExists(id))
        .then(
          (is) => (is ? 'found' : 'missing'),
          () => 'failed' as const,
        );
      if (!old) setAnswer({ id, state });
    }, 1000);
    return () => {
      old = true;
      clearTimeout(timer);
    };
  }, [id]);
  if (!id) return undefined;
  return answer?.id === id ? answer.state : 'checking';
}

/** The two sections of the Home page: a new game with or without a name, and the ID of a game that exists. */
export default function Start({ create, busy, error }: HomeProps) {
  const nav = useNavigate();
  const [name, setName] = useState('');
  const [joinId, setJoinId] = useState('');
  const slug = slugifyGameId(name);
  const typed = !!name.trim();
  const tooShort = typed && !isOpenableId(slug);
  const id = joinId.trim();
  const join = useJoinCheck(id);
  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!tooShort) void create(slug || undefined);
  };
  const handleJoin = (e: FormEvent) => {
    e.preventDefault();
    if (join === 'found') void nav(gameUrl(id));
  };
  return (
    <>
      <Block id="start" title="New Game">
        <Hint>Start a new session. Leave the name blank for a generated ID, or choose one your group will remember.</Hint>
        <form className="form" onSubmit={handleCreate}>
          <Field
            label="Custom game name (optional)"
            placeholder="e.g. tuesdays-at-the-hearth"
            value={name}
            onChange={setName}
            {...ID_FIELD}
          />
          <div className="id-says" role="status" data-tone={tooShort ? 'danger' : undefined}>
            {typed && !tooShort && (
              <span>
                hearthfire.camp/g/<b>{slug}-····</b>
              </span>
            )}
            {typed && (
              <p>{tooShort ? 'Use at least 3 letters or numbers.' : 'A short random ending is added, so the game is hard to guess.'}</p>
            )}
          </div>
          <Button variant="primary" type="submit" disabled={busy || tooShort}>
            {busy ? 'Creating…' : 'Create Game'}
          </Button>
          {error}
        </form>
      </Block>
      <Block id="open" title="Join Game">
        <form className="form" onSubmit={handleJoin}>
          <Field label="Game ID" placeholder="Paste your ID" value={joinId} onChange={setJoinId} {...ID_FIELD} />
          <div className="id-says" role="status" data-tone={join === 'missing' || join === 'failed' ? 'danger' : join}>
            {join && SAID[join]}
          </div>
          <Button type="submit" disabled={join !== 'found'}>
            Join
          </Button>
        </form>
      </Block>
    </>
  );
}
