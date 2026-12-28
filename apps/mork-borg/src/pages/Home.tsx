import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ErrorNote, Hint, recentIds, useRun, Button } from '@dice-jar/browser';
import { Frame } from '@dice-jar/app';
import { gameUrl, isOpenableId, MIN_GAME_ID, slugifyGameId } from '@dice-jar/game-id';
import { makeGameId, RECENT_GAMES } from '@/lib/gameId';
import { SectionTitle } from '@/ui/bits';
import lockup from '@/ui/lockup-light.svg';

export default function Home() {
  const nav = useNavigate();
  const [raw, setRaw] = useState('');
  const { busy, err, run } = useRun('Could not create a game. Check your connection and try again.');
  const slug = slugifyGameId(raw);
  const recent = recentIds(RECENT_GAMES);

  const open = (e: FormEvent) => {
    e.preventDefault();
    if (isOpenableId(slug)) nav(gameUrl(slug));
  };
  // Firestore loads on click, not with the landing page.
  const generate = () =>
    run(async () => {
      const id = makeGameId();
      await (await import('@/lib/games')).createGame(id);
      nav(gameUrl(id));
    });

  return (
    <Frame page="home">
      <section className="hero grain" data-theme="bile" aria-label="Corpseroll">
        <h1 className="hero__title">
          <img className="hero__logo" src={lockup} width="609" height="160" alt="Corpseroll" />
        </h1>
        <p className="hero__lede">
          Roll a wretch for the last days. Keep the party, its silver and its dead in one place, and roll where the whole table can see.
        </p>
      </section>

      <div className="doors">
        <section aria-labelledby="start">
          <SectionTitle index="I" id="start">
            Begin the descent
          </SectionTitle>
          <p>
            A new game gets an ID to share with your table. Anyone with the ID can see the game, and change or delete its characters, so it
            works like an unlisted link.
          </p>
          <Button size="lg" onPress={generate} disabled={busy}>
            {busy ? 'Digging…' : 'Generate game'}
          </Button>
          <ErrorNote>{err}</ErrorNote>
        </section>

        <section aria-labelledby="open">
          <SectionTitle index="II" id="open">
            Return to a game
          </SectionTitle>
          <form className="row" onSubmit={open}>
            <label className="field">
              <span className="micro-label">Game ID</span>
              <input value={raw} onChange={(e) => setRaw(e.target.value)} autoCapitalize="none" autoComplete="off" spellCheck={false} />
            </label>
            <Button type="submit" disabled={!isOpenableId(slug)}>
              Open
            </Button>
          </form>
          <Hint>
            {slug && slug !== raw ? `Opens ${slug}. ` : ''}Any ID you like: letters, numbers and dashes, {MIN_GAME_ID} or more. If no game
            has it yet, you can make it.
          </Hint>
          {recent.length > 0 && (
            <>
              <h3 className="micro-label">Recent</h3>
              <ul className="recent">
                {recent.map((id) => (
                  <li key={id}>
                    <Link to={gameUrl(id)}>{id}</Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </Frame>
  );
}
