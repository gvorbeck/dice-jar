import { lazy, Suspense } from 'react';
import { downloadJson, Hint } from '@dice-jar/browser';
import { readBackup } from '@dice-jar/firebase';
import { slugifyGameId } from '@dice-jar/game-id';
import { GameLockSection, SupporterSection } from './Premium';
import { Block } from './Block';
import { app } from './firebase';
import { openStore, type storeOf } from './store';
import type { Game } from './types';
import { GameBackup } from './GameBackup';

const DiscordTool = lazy(() => import('./DiscordTool'));
/** On in a build that sells premium: .env.production and .env.emulator set it. In any other build every feature is free. */
export const sellsPremium = () => !!import.meta.env['VITE_SUPPORTER'];

const FEATURES = ['Game backups', 'Printable character sheets', 'The whole roll log', 'More than 5 characters', 'A password for the game'];

/** The end of the Game page: backup, password, Discord and premium. */
// shortcut: backups and the whole roll log are checked in the browser only. Every player of a game can read all of it, so no rule can tell a backup
// from a page that shows the game (issue #297).
export function GameTools({
  gameId,
  game,
  store,
  premium,
  locked,
}: {
  gameId: string;
  game: Game;
  store: ReturnType<typeof storeOf>;
  premium: boolean;
  locked: boolean;
}) {
  const { site, records, discord, freePassword, ownBackup } = game;
  const { noun, plural } = records[0]!; // the characters
  const names: [string, string] = [noun.toLowerCase(), plural.toLowerCase()];
  const download = async () => downloadJson(`${gameId}.${slugifyGameId(site.name)}.json`, await store.exportGame(gameId));
  const loadReader = async () => {
    const { view, store: characters } = await openStore(records[0]!);
    const { fromFile } = view;
    if (fromFile) return (raw: unknown) => fromFile(raw, gameId);
    const { fromBackup } = characters;
    if (!fromBackup) throw new Error('This record has no backup');
    return (raw: unknown) => readBackup(raw, site.name, gameId).map(fromBackup);
  };
  // shortcut: a backup holds the characters only; add the other collections to the file when a table asks for it.
  const left = records.slice(1).map((r) => ` ${r.plural} are not in the backup yet.`);
  return (
    <>
      {premium && !ownBackup && (
        <Block id="backup" title="Backup">
          <GameBackup
            download={download}
            load={loadReader}
            add={(list) => store.addCharacters(gameId, list)}
            noun={names}
            fileLabel="Backup file"
          >
            <Hint>
              A backup holds every {names[0]} and the roll log. Adding from a file skips one that the game already has. The roll log is not
              restored.{left}
            </Hint>
          </GameBackup>
        </Block>
      )}
      {(freePassword || (sellsPremium() && premium)) && (
        <Block id="password" title="Password">
          <GameLockSection app={app} gameId={gameId} locked={locked} />
        </Block>
      )}
      {discord && premium && (
        <Suspense>
          <DiscordTool gameId={gameId} />
        </Suspense>
      )}
      {sellsPremium() && (
        <SupporterSection
          app={app}
          gameId={gameId}
          premium={premium}
          features={discord ? [...FEATURES, 'A Discord bot, and rolls posted to a channel'] : FEATURES}
        />
      )}
    </>
  );
}
