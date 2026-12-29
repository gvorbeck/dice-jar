import { useState, type ComponentType, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, ErrorNote, Hint, recentIds, useRun } from '@dice-jar/browser';
import { gameUrl, isOpenableId, MIN_GAME_ID, newGameId, slugifyGameId } from '@dice-jar/game-id';
import { Block } from './Block';
import { useGameFile } from './context';
import { Frame } from './Frame';

/** The first page: the name and the art of the app, a way to make a game, and a way to open one. */
export default function Home({ Hero }: { Hero?: ComponentType | undefined }) {
  const { game } = useGameFile();
  const word = game.words?.game ?? 'Game';
  const noun = word.toLowerCase();
  const plural = (game.records[0]?.plural ?? 'Characters').toLowerCase();
  const nav = useNavigate();
  const [raw, setRaw] = useState('');
  const { busy, err, run } = useRun(`Could not create a ${noun}. Check your connection and try again.`);
  const slug = slugifyGameId(raw);
  const recent = recentIds(game.recentKey);

  const handleOpen = (e: FormEvent) => {
    e.preventDefault();
    if (isOpenableId(slug)) void nav(gameUrl(slug));
  };
  // The words and Firestore load on click, not with this page.
  const generate = () =>
    run(async () => {
      const [words, { createGame }] = await Promise.all([game.idWords(), import('./store')]);
      const id = newGameId(words.map(slugifyGameId));
      await createGame(game, id);
      void nav(gameUrl(id));
    });

  return (
    <Frame page="home">
      <div className="hero">
        <h1 className="page__title">{game.site.name}</h1>
        {Hero && <Hero />}
      </div>
      <div className="sections">
        <Block id="start" title={`New ${noun}`}>
          <p>
            A new {noun} gets an ID to share with your table. Anyone with the ID can see the {noun}, and change or delete its {plural}, so
            it works like an unlisted link.
          </p>
          <Button onPress={generate} disabled={busy}>
            {busy ? 'Creating…' : (game.words?.newGame ?? `Generate ${noun}`)}
          </Button>
          <ErrorNote>{err}</ErrorNote>
        </Block>
        <Block id="open" title={`Open a ${noun}`}>
          <form className="form" onSubmit={handleOpen}>
            <label className="field">
              <span className="field__label">{word} ID</span>
              <input value={raw} onChange={(e) => setRaw(e.target.value)} autoCapitalize="none" autoComplete="off" spellCheck={false} />
            </label>
            <Button type="submit" disabled={!isOpenableId(slug)}>
              Open
            </Button>
          </form>
          <Hint>
            {slug && slug !== raw ? `Opens ${slug}. ` : ''}Any ID you like: letters, numbers and dashes, {MIN_GAME_ID} or more. If no {noun}{' '}
            has it yet, you can create it.
          </Hint>
          {recent.length > 0 && (
            <>
              <h3>Recent</h3>
              <ul className="recent">
                {recent.map((id) => (
                  <li key={id}>
                    <Link to={gameUrl(id)}>{id}</Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Block>
      </div>
    </Frame>
  );
}
