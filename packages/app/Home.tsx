import { useState, type ComponentType, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, ErrorNote, Hint, useRun } from '@dice-jar/browser';
import { gameUrl, isOpenableId, MIN_GAME_ID, newGameId, slugifyGameId, withRandomEnding } from '@dice-jar/game-id';
import { Block } from './Block';
import { useGameFile } from './context';
import { Frame } from './Frame';
import type { HomeProps } from './types';
import { recentIds } from './recentIds';

/** An ID that Firestore made: 20 random letters and digits. An old game can have one, and it opens as it is. A typed name of 20 letters has no digit and no two capitals side by side. */
const FIRESTORE_ID = /^(?=.*(\d|[A-Z]{2}))[A-Za-z0-9]{20}$/;

/** One button makes a game with an ID of words. The field opens any ID, and the next page can make a game with it. */
function Start({ create, busy, error }: HomeProps) {
  const { game } = useGameFile();
  const word = game.words?.game ?? 'Game';
  const noun = word.toLowerCase();
  const plural = (game.records[0]?.plural ?? 'Characters').toLowerCase();
  const nav = useNavigate();
  const [raw, setRaw] = useState('');
  const typed = raw.trim();
  const made = FIRESTORE_ID.test(typed);
  const id = made ? typed : slugifyGameId(raw);
  const opens = made || isOpenableId(id);
  const recent = recentIds(game.recentKey);
  const handleOpen = (e: FormEvent) => {
    e.preventDefault();
    if (opens) void nav(gameUrl(id));
  };
  return (
    <>
      <Block id="start" title={`New ${noun}`}>
        <p>
          A new {noun} gets an ID to share with your table. Anyone with the ID can see the {noun}, and change or delete its {plural}, so it
          works like an unlisted link.
        </p>
        <Button onPress={() => create()} disabled={busy}>
          {busy ? 'Creating…' : (game.words?.newGame ?? `Generate ${noun}`)}
        </Button>
        {error}
      </Block>
      <Block id="open" title={`Open a ${noun}`}>
        <form className="form" onSubmit={handleOpen}>
          <label className="field">
            <span className="field__label">{word} ID</span>
            <input value={raw} onChange={(e) => setRaw(e.target.value)} autoCapitalize="none" autoComplete="off" spellCheck={false} />
          </label>
          <Button type="submit" disabled={!opens}>
            Open
          </Button>
        </form>
        <Hint>
          {id && id !== raw ? `Opens ${id}. ` : ''}Any ID you like: letters, numbers and dashes, {MIN_GAME_ID} or more. If no {noun} has it
          yet, you can create it.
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
    </>
  );
}

/** The first page: the name and the art of the app, a way to make a game, and a way to open one. */
export default function Home({ Hero, Own = Start }: { Hero?: ComponentType | undefined; Own?: ComponentType<HomeProps> | undefined }) {
  const { game } = useGameFile();
  const nav = useNavigate();
  const { busy, err, run } = useRun(
    `Could not create a ${(game.words?.game ?? 'Game').toLowerCase()}. Check your connection and try again.`,
  );
  // The words and Firestore load on click, not with this page.
  const create = (name?: string) =>
    run(async () => {
      const [words, { createGame }] = await Promise.all([game.idWords(), import('./store')]);
      const id = name ? withRandomEnding(slugifyGameId(name)) : newGameId(words.map(slugifyGameId));
      await createGame(game, id);
      void nav(gameUrl(id), { state: { isNew: true } });
    });
  return (
    <Frame page="home">
      <div className="hero">
        <h1 className="page__title">{game.site.name}</h1>
        {Hero && <Hero />}
      </div>
      <div className="sections">
        <Own create={create} busy={busy} error={<ErrorNote>{err}</ErrorNote>} />
      </div>
    </Frame>
  );
}
