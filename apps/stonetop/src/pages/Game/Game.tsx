import { useState, useCallback, useMemo, useEffect, useRef, memo, useDeferredValue } from 'react';
import { Button as AriaButton, GridList, GridListItem, useDragAndDrop } from 'react-aria-components';
import { cn } from '@dice-jar/cn';
import { useParams, Link, useLocation } from 'react-router-dom';
import { characterUrl, gameUrl } from '@dice-jar/game-id';
import { useSiteTitle, Button, ConfirmDialog, ErrorNote, useOlderPages, useRun, useToast } from '@dice-jar/browser';
import { FREE_CHARACTERS, FREE_CHARACTERS_NOTE, GameLockSection, SupporterSection, usePremium } from '@dice-jar/supporter';
import { SITE } from '@/lib/site';
import { app } from '@/lib/firebase';
import { useGame } from '@/lib/useGame';
import { olderRolls } from '@/lib/gameV2';
import { DEFAULT_GAME_NAME, getPlaybook, PLAYBOOKS } from '@/lib/constants';
import { Heading, Icon, Text } from '@/ui';
import { GameIdModal } from './modals/GameIdModal';
import { AddCharacterModal } from './modals/AddCharacterModal';
import { GameGuard } from '@/ui/GameGuard/GameGuard';
import { PageLayout } from '@/ui/PageLayout/PageLayout';
import { RollLog } from '@/character/RollLog/RollLog';
import { GameDataActions } from './GameDataActions';
import type { Character, GameSession } from '@/model';

interface LocationState {
  isNew?: boolean;
}

interface CharacterRowProps {
  character: Character;
  gameId: string;
  showGrip: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onRemove: (character: Character) => void;
  onMove: (id: string, direction: -1 | 1) => void;
}

const characterLabel = (character: Character) => {
  const playbookLabel = `${getPlaybook(character.playbook)?.label ?? character.playbook} Playbook`;
  const characterName = character.name?.trim();
  return characterName ? `${characterName} — ${playbookLabel}` : playbookLabel;
};

const CharacterRow = memo(({ character, gameId, showGrip, canMoveUp, canMoveDown, onRemove, onMove }: CharacterRowProps) => {
  const buttonLabel = characterLabel(character);
  const handleRemove = useCallback(() => onRemove(character), [onRemove, character]);
  const handleMoveUp = useCallback(() => onMove(character.id, -1), [onMove, character.id]);
  const handleMoveDown = useCallback(() => onMove(character.id, 1), [onMove, character.id]);
  const linkCx = cn('btn', 'game-character-link', 'grow');

  return (
    <GridListItem id={character.id} textValue={buttonLabel} className="game-character-row">
      {showGrip && (
        <span className="game-reorder-controls">
          <AriaButton slot="drag" className="game-grip-handle">
            <Icon name="grip" size="small" />
          </AriaButton>
          {/* Collapsed by default; expands when an arrow gains keyboard focus so the
              row stays uncluttered for mouse users while keyboard users can still reorder. */}
          <span className="game-move-buttons">
            <Button
              variant="ghost"
              icon={<Icon name="chevron-up" size="small" />}
              size="sm"
              className="game-move-btn"
              aria-label={`Move ${buttonLabel} up`}
              disabled={!canMoveUp}
              onPress={handleMoveUp}
            />
            <Button
              variant="ghost"
              icon={<Icon name="chevron-down" size="small" />}
              size="sm"
              className="game-move-btn"
              aria-label={`Move ${buttonLabel} down`}
              disabled={!canMoveDown}
              onPress={handleMoveDown}
            />
          </span>
        </span>
      )}
      <Link to={characterUrl(gameId, character.id)} className={linkCx} data-variant="secondary" data-size="xl" data-full-width>
        <span className="game-character-btn-text">{buttonLabel}</span>
      </Link>
      <Button
        size="md"
        variant="ghost"
        icon={<Icon name="trash" size="small" />}
        className="game-remove-character-btn"
        aria-label={`Remove ${buttonLabel}`}
        onPress={handleRemove}
      />
    </GridListItem>
  );
});

interface GameContentProps {
  g: GameSession;
  id: string;
  restoreToken: string | undefined;
  showIdModal: boolean;
  showAddCharacter: boolean;
  onCloseIdModal: () => void;
  onCloseAddCharacter: () => void;
  onOpenAddCharacter: () => void;
  onSaveTitle: (name: string) => Promise<void>;
  onAddCharacter: ReturnType<typeof useGame>['addCharacter'];
  onRemoveCharacter: ReturnType<typeof useGame>['removeCharacter'];
  onReorderCharacters: ReturnType<typeof useGame>['reorderCharacters'];
  onReplaceGameData: ReturnType<typeof useGame>['replaceGameData'];
}

/** The newest rolls, live, and in a premium game the older ones a page at a time. */
const RecentRolls = ({ id, rolls, premium }: { id: string; rolls: GameSession['diceRolls']; premium: boolean }) => {
  const newestRolls = useMemo(() => [...(rolls ?? [])].reverse(), [rolls]);
  const loadOlder = useCallback((before: number) => olderRolls(id, before), [id]);
  const history = useOlderPages(newestRolls, loadOlder);
  const older = useRun('Could not load older rolls. Check your connection and try again.');
  const showOlder = () => older.run(history.more);
  return (
    <div className="game-section">
      <Heading as="h2" size="label">
        Recent Rolls
      </Heading>
      <RollLog rolls={history.list} />
      {/* shortcut: only the browser holds a free game to the newest 50 rolls; the rules let anyone read the whole log (issue #135). */}
      {import.meta.env['VITE_SUPPORTER'] && premium && !history.done && (
        <Button variant="secondary" onPress={showOlder} disabled={older.busy}>
          Show older rolls
        </Button>
      )}
      <ErrorNote>{older.err}</ErrorNote>
    </div>
  );
};

const GameContent = ({
  g,
  id,
  restoreToken,
  showIdModal,
  showAddCharacter,
  onCloseIdModal,
  onCloseAddCharacter,
  onOpenAddCharacter,
  onSaveTitle,
  onAddCharacter,
  onRemoveCharacter,
  onReorderCharacters,
  onReplaceGameData,
}: GameContentProps) => {
  const gameName = g.name || DEFAULT_GAME_NAME;
  useSiteTitle(SITE, gameName);
  const premium = usePremium(app, id, g.supporterUntil ?? null);
  // Open the new game's ID modal one render after the page: in the same render it makes the header inert before React Aria checks its buttons, which warns.
  const idModalOpen = useDeferredValue(showIdModal, false);
  const [removingCharacter, setRemovingCharacter] = useState<Character | null>(null);
  const removal = useRun();
  const { addToast } = useToast();
  const [orderedCharacters, setOrderedCharacters] = useState<Character[]>(g.characters);
  const [moveAnnouncement, setMoveAnnouncement] = useState('');
  const orderedCharactersRef = useRef<Character[]>(g.characters);

  // While a reorder is being saved the local order is the truth: a snapshot that still has the old order must not
  // snap the list back. Once the save settles (done or failed), the latest server order wins again.
  const latestCharactersRef = useRef<Character[]>(g.characters);
  const savesInFlight = useRef(0);

  useEffect(() => {
    latestCharactersRef.current = g.characters;
    if (savesInFlight.current > 0) return;
    setOrderedCharacters(g.characters);
    orderedCharactersRef.current = g.characters;
  }, [g.characters]);

  const saveOrder = useCallback(
    (next: Character[]) => {
      savesInFlight.current += 1;
      onReorderCharacters(next)
        .catch(() => {})
        .finally(() => {
          savesInFlight.current -= 1;
          if (savesInFlight.current > 0) return;
          setOrderedCharacters(latestCharactersRef.current);
          orderedCharactersRef.current = latestCharactersRef.current;
        });
    },
    [onReorderCharacters],
  );

  const handleRemoveCharacter = useCallback((character: Character) => setRemovingCharacter(character), []);
  const handleCloseRemoveModal = useCallback(() => setRemovingCharacter(null), []);
  const handleConfirmRemove = async () => {
    if (!removingCharacter) return;
    const removed = await removal.run(() => onRemoveCharacter(removingCharacter.id));
    if (removed) setRemovingCharacter(null);
    else addToast('Failed to remove character. Please try again.', 'error');
  };

  const existingPlaybooks = useMemo(() => g.characters.map((c) => c.playbook), [g.characters]);
  // shortcut: the character limit is checked in the browser only, so a determined player can get around it (issue #297).
  const full = !!import.meta.env['VITE_SUPPORTER'] && !premium && g.characters.length >= FREE_CHARACTERS;
  const cannotAdd = full || existingPlaybooks.length >= PLAYBOOKS.length;

  // Keyboard-accessible reordering: move a character one slot up (-1) or down (1).
  const handleMoveCharacter = useCallback(
    (id: string, direction: -1 | 1) => {
      const prev = orderedCharactersRef.current;
      const from = prev.findIndex((c) => c.id === id);
      const to = from + direction;
      if (from === -1 || to < 0 || to >= prev.length) return;
      const next = [...prev];
      next.splice(to, 0, next.splice(from, 1)[0]!);
      orderedCharactersRef.current = next;
      setOrderedCharacters(next);
      const moved = next[to]!;
      const label = moved.name?.trim() || getPlaybook(moved.playbook)?.label || moved.playbook;
      setMoveAnnouncement(`${label} moved to position ${to + 1} of ${next.length}.`);
      saveOrder(next);
    },
    [saveOrder],
  );

  const showGrip = orderedCharacters.length > 1;

  // Pointer, touch and keyboard drag-and-drop come from React Aria; the move buttons stay as a second route.
  const { dragAndDropHooks } = useDragAndDrop({
    getItems: (keys) => [...keys].map((key) => ({ 'text/plain': String(key) })),
    onReorder: (e) => {
      const moving = new Set(e.keys);
      const rest = orderedCharactersRef.current.filter((c) => !moving.has(c.id));
      const picked = orderedCharactersRef.current.filter((c) => moving.has(c.id));
      const at = rest.findIndex((c) => c.id === e.target.key) + (e.target.dropPosition === 'after' ? 1 : 0);
      const next = [...rest.slice(0, at), ...picked, ...rest.slice(at)];
      orderedCharactersRef.current = next;
      setOrderedCharacters(next);
      saveOrder(next);
    },
  });

  return (
    <>
      {/* Mounted only while open so per-open UI state (spinners, copy feedback)
          resets on each open without a reset effect. */}
      {idModalOpen && <GameIdModal gameId={id} open={idModalOpen} onClose={onCloseIdModal} />}
      {showAddCharacter && (
        <AddCharacterModal
          open={showAddCharacter}
          onClose={onCloseAddCharacter}
          existingPlaybooks={existingPlaybooks}
          onAdd={onAddCharacter}
        />
      )}
      {!!removingCharacter && (
        <ConfirmDialog
          title="Remove character?"
          confirm={removal.busy ? 'Removing…' : 'Remove character'}
          keepOpen
          pending={removal.busy}
          onConfirm={handleConfirmRemove}
          onClose={handleCloseRemoveModal}
        >
          <strong>{characterLabel(removingCharacter)}</strong> will be permanently removed from this game. All character data will be lost
          and cannot be recovered.
        </ConfirmDialog>
      )}
      <PageLayout
        title={gameName}
        titleLabel="Edit game name"
        gameId={id}
        onSaveTitle={onSaveTitle}
        titleMark={
          import.meta.env['VITE_SUPPORTER'] &&
          premium && <span className="premium-mark" role="img" aria-label="Premium game" title="Premium game" />
        }
        // shortcut: premium features are checked in the browser only, so a determined player can get around it; acceptable for a backup (issue #135).
        actions={
          import.meta.env['VITE_SUPPORTER'] &&
          premium && <GameDataActions gameId={id} gameName={gameName} onReplaceGameData={onReplaceGameData} />
        }
      >
        <div className="game-sections">
          <div className="game-section__characters game-section">
            <Heading as="h2" size="label">
              Characters
            </Heading>
            <div className="game-sr-only sr-only" role="status" aria-live="polite" aria-atomic="true">
              {moveAnnouncement}
            </div>
            {orderedCharacters.length === 0 ? (
              <div className="game-placeholder">
                <Text color="muted">Your party roster is empty. Add a character to get started.</Text>
              </div>
            ) : (
              <GridList aria-label="Characters" items={orderedCharacters} dragAndDropHooks={dragAndDropHooks} className="col gap-3">
                {(character) => (
                  <CharacterRow
                    character={character}
                    gameId={id}
                    showGrip={showGrip}
                    canMoveUp={orderedCharacters[0]?.id !== character.id}
                    canMoveDown={orderedCharacters[orderedCharacters.length - 1]?.id !== character.id}
                    onRemove={handleRemoveCharacter}
                    onMove={handleMoveCharacter}
                  />
                )}
              </GridList>
            )}
            <Button variant="secondary" size="xl" fullWidth onPress={onOpenAddCharacter} disabled={cannotAdd}>
              Add Character Playbook
            </Button>
            {full && (
              <Text color="muted" size="sm">
                {FREE_CHARACTERS_NOTE}
              </Text>
            )}
          </div>

          <div className="game-section__right">
            <div className="game-section">
              <Heading as="h2" size="label">
                Stonetop
              </Heading>
              <Link to={`${gameUrl(id)}/steading`} className="btn" data-variant="secondary" data-size="xl" data-full-width>
                Open Steading Playbook
              </Link>
            </div>

            <div className="game-section">
              <Heading as="h2" size="label">
                GM Playbook
              </Heading>
              <Link to={`${gameUrl(id)}/gm`} className="btn" data-variant="secondary" data-size="xl" data-full-width>
                Open GM Playbook
              </Link>
            </div>

            {/* A restore replaces the roll log, so the older rolls loaded before it go: only this part starts again. */}
            <RecentRolls key={restoreToken} id={id} rolls={g.diceRolls} premium={premium} />
          </div>
        </div>
        {/* VITE_SUPPORTER turns premium on for a build: .env.production and .env.emulator set it (issue #135). */}
        {import.meta.env['VITE_SUPPORTER'] && (
          <>
            {premium && (
              <section className="game-section game-section--below" aria-labelledby="password">
                <Heading as="h2" size="label" id="password">
                  Password
                </Heading>
                <GameLockSection app={app} gameId={id} locked={!!g.locked} />
              </section>
            )}
            <SupporterSection
              app={app}
              gameId={id}
              premium={premium}
              features={[
                'Game backups',
                'Printable character sheets',
                'The whole roll log',
                'More than 5 characters',
                'A password for the game',
              ]}
            />
          </>
        )}
      </PageLayout>
    </>
  );
};

export const Game = () => {
  const { gameId: id = '' } = useParams();
  const { state } = useLocation();
  const { game, loading, locked, error, restoreToken, updateGameName, addCharacter, removeCharacter, reorderCharacters, replaceGameData } =
    useGame(id);
  const [showIdModal, setShowIdModal] = useState((state as LocationState | null)?.isNew === true);
  const [showAddCharacter, setShowAddCharacter] = useState(false);

  const handleCloseIdModal = useCallback(() => setShowIdModal(false), []);
  const handleCloseAddCharacter = useCallback(() => setShowAddCharacter(false), []);
  const handleOpenAddCharacter = useCallback(() => setShowAddCharacter(true), []);

  return (
    <GameGuard
      gameId={id}
      locked={locked}
      loading={loading}
      error={error}
      game={game}
      loadingText="Loading game…"
      notFoundMessage={`No game with ID "${id}" exists.`}
    >
      {(g) => (
        <GameContent
          g={g}
          id={id}
          restoreToken={restoreToken}
          showIdModal={showIdModal}
          showAddCharacter={showAddCharacter}
          onCloseIdModal={handleCloseIdModal}
          onCloseAddCharacter={handleCloseAddCharacter}
          onOpenAddCharacter={handleOpenAddCharacter}
          onSaveTitle={updateGameName}
          onAddCharacter={addCharacter}
          onRemoveCharacter={removeCharacter}
          onReorderCharacters={reorderCharacters}
          onReplaceGameData={replaceGameData}
        />
      )}
    </GameGuard>
  );
};
