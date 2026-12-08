import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ErrorNote, Hint, recentIds, useRun } from '@dice-jar/browser';
import { isOpenableId, MIN_GAME_ID, slugifyGameId } from '@dice-jar/game-id';
import { makeGameId, RECENT_GAMES } from '@/lib/gameId';
import { gameUrl, MAX_ID } from '@/lib/paths';
import { SectionTitle } from '@/ui/bits';
import lockup from '@/ui/lockup-light.svg';
import { Page } from './Page';

export default function Home() {
  const nav = useNavigate();
  const [raw, setRaw] = useState('');
  const { busy, err, run } = useRun('Could not create a game. Check your connection and try again.');
  const slug = slugifyGameId(raw, MAX_ID);
  const recent = recentIds(RECENT_GAMES);

  const open = (e: FormEvent) => {
    e.preventDefault();
    if (isOpenableId(slug, MAX_ID)) nav(gameUrl(slug));
  };
  // Firestore loads on click, not with the landing page.
  const generate = () =>
    run(async () => {
      const id = makeGameId();
      await (await import('@/lib/games')).createGame(id);
      nav(gameUrl(id));
    });

  return (
    <Page masthead={false}>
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
            A new game gets an ID to share with your table. Anyone with the ID can see its characters and rolls, so it works like an
            unlisted link.
          </p>
          <button className="btn" data-size="lg" onClick={generate} disabled={busy}>
            {busy ? 'Digging…' : 'Generate game'}
          </button>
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
            <button className="btn" disabled={!isOpenableId(slug, MAX_ID)}>
              Open
            </button>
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
    </Page>
  );
}
