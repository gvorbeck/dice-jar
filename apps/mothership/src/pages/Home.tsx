import { useId, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ErrorNote, Hint, recentIds, useRun, Button } from '@dice-jar/browser';
import { Frame } from '@dice-jar/app';
import { gameUrl, isOpenableId, MIN_GAME_ID, slugifyGameId } from '@dice-jar/game-id';
import { makeGameId, RECENT_GAMES } from '@/lib/gameId';
import { Panel } from '@/ui/bits';
import { Monitor } from '@/ui/Monitor';

export default function Home() {
  const nav = useNavigate();
  const [raw, setRaw] = useState('');
  const { busy, err, run } = useRun('Could not create a crew. Check your connection and try again.');
  const inputId = useId();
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
    <Frame page="home" status="NO ACCOUNTS. YOUR LINK IS YOUR KEY.">
      <div className="hero">
        <h1 className="hero__title">FLATLINE</h1>
        <p className="hero__lede">Character sheets and crew vitals for Mothership.</p>
      </div>
      <Monitor stress={4} android={false} tag="SYSTEM" size="home" />
      <div className="doors">
        <Panel title="JOIN A CREW" titleId="open">
          <form className="join" onSubmit={open}>
            <label htmlFor={inputId}>Crew ID</label>
            <input
              id={inputId}
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              placeholder="karg-7f3k2a"
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
            />
            <Button type="submit" variant="primary" disabled={!isOpenableId(slug)}>
              OPEN CREW
            </Button>
          </form>
          <Hint>
            {slug && slug !== raw ? `Opens ${slug}. ` : ''}Letters, numbers and dashes, {MIN_GAME_ID} or more. If no crew has the ID yet,
            you can create it.
          </Hint>
        </Panel>
        <Panel title="NEW CREW" titleId="start">
          <p>Start a crew and send the link to your table. Anyone with the link can see the crew, and change or delete its characters.</p>
          <Button variant="primary" onPress={generate} disabled={busy}>
            {busy ? 'CREATING…' : 'CREATE CREW'}
          </Button>
          <ErrorNote>{err}</ErrorNote>
        </Panel>
        {recent.length > 0 && (
          <Panel title="RECENT" titleId="recent">
            <ul className="recent">
              {recent.map((id) => (
                <li key={id}>
                  <Link to={gameUrl(id)}>
                    <span aria-hidden="true">&gt; </span>
                    {id}
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>
    </Frame>
  );
}
