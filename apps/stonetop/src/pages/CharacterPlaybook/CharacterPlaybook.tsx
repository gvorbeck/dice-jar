import { useRef, useCallback, useMemo, useInsertionEffect, useState, lazy } from 'react';
import { useHashTabs } from '@/lib/useHashTabs';
import { useParams, Link } from 'react-router-dom';
import { useSiteTitle, Button, ConfirmDialog, useRun, useToast } from '@dice-jar/browser';
import { useSectionLayout } from '@/lib/useSectionLayout';
import { SITE } from '@/lib/site';
import { app } from '@/lib/firebase';
import { usePremium } from '@dice-jar/supporter';
import { useGame } from '@/lib/useGame';
import { useNotesActions } from '@/lib/useNotesActions';
import { SharedNotes, type NotesActions } from '@/playbook/SharedNotes/SharedNotes';
import { PLAYBOOKS, getPlaybook } from '@/lib/constants';
import { Heading, ScrollToTop, PageTabs, tabBadgeClass, Icon, Text, ArrangeContext } from '@/ui';
import { AddInsertModal } from './modals/AddInsertModal';
import { GameGuard } from '@/ui/GameGuard/GameGuard';
import { PageLayout } from '@/ui/PageLayout/PageLayout';
import { buildGameNav, type GameNav } from '@/ui/PageHeader/gameNav';
import { Inventory } from '@/character/sections';
import { PCPlaybookTab } from './PCPlaybookTab';
import { getPlaybookTabs, lazyTab } from './playbookTabs';
// The Arcana tab pulls in ~2,850 lines of card data plus its panel UI. It's
// only ever shown when the user opens the Arcana tab, so lazy-load it to keep
// that weight out of the initial CharacterPlaybook bundle. Tabs already gates
// mounting on first activation, so the chunk is fetched exactly when needed.
const ArcanaTab = lazy(() =>
  import('@/character/sections/Arcana/ArcanaTab').then((m) => ({
    default: m.ArcanaTab,
  })),
);
import { featurePatch, resolvePlaybookFeatures } from '@/lib/resolvePlaybookFeatures';
import { getMarkedInstinctOverride } from '@/lib/consequenceActions';
import { useAutoFollowers } from '@/lib/useAutoFollowers';
import { useInsertTabs } from '@/lib/useInsertTabs';
// User-addable inserts (Revenant, Ghost, …) live in one declarative registry — their ids,
// labels, lazy components and removal cleanup all come from there.
import { INSERT_TABS, getInsertTab } from '@/lib/insertTabs';
import { computeInvocationBadge } from '@/lib/useInvocationBadge';
import { BURN_BRIGHTLY_COST, canBurnBrightly, requireBurnBrightly } from '@/lib/burnBrightly';
import type { SheetGuard } from '@/lib/statDeltas';
import type { AdditiveStat, Character, CharacterData, GameSession, LoggedRoll, NotesLock, PlaybookType, PlaybookFeatures } from '@/model';
import type { RollReport } from '@/character/Move/RollAffordance';
import { CharacterRollContext } from '@/character/Move/CharacterRollContext';

const getCharacterLevel = (character: Character): number => {
  const parsed = parseInt(character.data?.statLevel ?? '', 10);
  return isNaN(parsed) ? character.level : parsed;
};

const INSERT_INSTINCT_KEYS: { feature: keyof PlaybookFeatures; label: string }[] = [
  { feature: 'revenantInstinct', label: 'Revenant' },
  { feature: 'ghostInstinct', label: 'Ghost' },
  { feature: 'thrallInstinct', label: 'Thrall' },
];

interface SheetProps {
  character: Character;
  playbookOption: (typeof PLAYBOOKS)[number];
  id: string;
  prosperity: number;
  nav: GameNav;
  updateCharacterName: (characterId: string, name: string) => Promise<void>;
  updateCharacterData: (characterId: string, data: Partial<CharacterData>, onlyMissing?: boolean) => Promise<void>;
  adjustCharacterStats: (characterId: string, deltas: Partial<Record<AdditiveStat, number>>, guard?: SheetGuard) => Promise<void>;
  logRoll: (roll: LoggedRoll) => Promise<void>;
  notesHtml: string | undefined;
  notesLock: NotesLock | undefined;
  notesActions: NotesActions;
  supporterUntil: number | null;
}

const CharacterSheet = ({
  character,
  playbookOption,
  id,
  prosperity,
  nav,
  updateCharacterName,
  updateCharacterData,
  adjustCharacterStats,
  logRoll,
  notesHtml,
  notesLock,
  notesActions,
  supporterUntil,
}: SheetProps) => {
  const premium = usePremium(app, id, supporterUntil);
  const headerRef = useRef<HTMLDivElement>(null);
  // Section order is per playbook (each has its own sections) and per browser, so one player's layout never changes another's.
  const sectionLayout = useSectionLayout(`hearthfire-layout-${character.playbook}`);
  const [arranging, setArranging] = useState(false);
  // One live region for the page, so a reset replaces the last move's message instead of leaving it stale.
  const [arrangeStatus, setArrangeStatus] = useState('');
  const arrange = { ...sectionLayout, arranging, announce: setArrangeStatus };
  const resetLayout = () => {
    sectionLayout.reset();
    setArrangeStatus("Layout reset to the book's order.");
  };

  // Turn a move roll into a shared-log entry stamped with this character's identity and the current time,
  // then fire-and-forget the write (a dropped log entry is acceptable UX; reportSave surfaces failures).
  const handleRoll = useCallback(
    (moveName: string, report: RollReport) => {
      const createdAt = Date.now();
      const roll: LoggedRoll = {
        // Keyed on the roll's own id, not the timestamp: switching a roll to advantage/disadvantage
        // re-reports the same roll, and logRoll's id-merge then edits that entry instead of adding one.
        id: `${character.id}-${report.rollId}`,
        characterId: character.id,
        characterName: character.name?.trim() || '',
        moveName,
        stat: report.stat,
        ...(report.resource && { resource: report.resource }),
        dice: report.dice,
        dropped: report.dropped,
        mod: report.mod,
        total: report.total,
        mode: report.mode,
        band: report.band,
        ...(report.burned && { burned: report.burned }),
        createdAt,
      };
      logRoll(roll).catch(() => {});
    },
    [logRoll, character.id, character.name],
  );

  // One roll context for the whole sheet, so every Move — Moves tab, Arcana mysteries, inserts — offers
  // rolling without threading. Memoized so the value reference only changes when the data or callback do.
  const burn = useMemo(
    () => ({
      available: canBurnBrightly(character.data),
      // Rejects when the XP can't be paid (the save failed, or another device spent it first), and the roll gets no bonus.
      onBurn: () => adjustCharacterStats(character.id, { statXp: -BURN_BRIGHTLY_COST }, requireBurnBrightly),
    }),
    [character.data, character.id, adjustCharacterStats],
  );
  const rollContextValue = useMemo(() => ({ data: character.data, onRoll: handleRoll, burn }), [character.data, handleRoll, burn]);

  const handleSaveCharacterData = useCallback(
    (data: Partial<CharacterData>, onlyMissing?: boolean) => updateCharacterData(character.id, data, onlyMissing),
    [updateCharacterData, character.id],
  );

  const handleAdjustCharacterStats = useCallback(
    (deltas: Partial<Record<'statArmor' | 'statHp', number>>) => adjustCharacterStats(character.id, deltas),
    [adjustCharacterStats, character.id],
  );

  const handleSaveCharacterName = useCallback(
    (name: string) => updateCharacterName(character.id, name),
    [updateCharacterName, character.id],
  );

  const { data: characterData, playbook } = character;

  useAutoFollowers(characterData?.specialPossessions, characterData?.inserts, handleSaveCharacterData);

  const canAddInsert = (characterData?.inserts ?? []).length < INSERT_TABS.length;
  const characterName = character.name?.trim();
  const playbookLabel = `${playbookOption.label} Playbook`;

  const playbookTabs = getPlaybookTabs(playbook, characterData);

  const level = getCharacterLevel(character);
  const features = resolvePlaybookFeatures(characterData);
  const insertInstinctMatch = INSERT_INSTINCT_KEYS.find(({ feature }) => !!features[feature]);
  // A marked arcana consequence can replace the Instinct (e.g. the Lidless Orb's "Disgust"); show its
  // text. Falls back to the insert-instinct note. Either way the Instinct section renders read-only.
  const consequenceInstinct = getMarkedInstinctOverride(characterData);
  const insertInstinctNote = consequenceInstinct
    ? `Replaced: ${consequenceInstinct}`
    : insertInstinctMatch
      ? `Replaced by your ${insertInstinctMatch.label} instinct`
      : undefined;

  const showInvocationsBadge = computeInvocationBadge(playbook, level, features);

  // Stable ref so useInsertTabs can call setActiveIndex without being a dep of tabs
  const setActiveIndexRef = useRef<(i: number) => void>(() => {});

  // Every tab that precedes the inserts: the three static tabs plus this playbook's own. Built
  // separately from `col` so useInsertTabs can be handed the count — it needs it before the
  // insert tabs, which depend on the hook's own remove handlers, can be built.
  const nonInsertTabs = useMemo(
    () => [
      {
        id: 'pc-playbook',
        label: 'PC Playbook',
        content: (
          <PCPlaybookTab
            playbook={playbook}
            data={characterData}
            level={level}
            playbookOption={playbookOption}
            onSave={handleSaveCharacterData}
            insertInstinctNote={insertInstinctNote}
          />
        ),
      },
      {
        id: 'inventory',
        label: 'Inventory',
        content: <Inventory data={characterData} prosperity={prosperity} onSave={handleSaveCharacterData} />,
      },
      {
        id: 'arcana',
        label: 'Arcana',
        // Arcana alone needs the transactional stat-adjuster, for the Armor/HP deltas a marked
        // consequence applies; every other tab here only takes onSave.
        content: lazyTab(
          <ArcanaTab data={characterData} onSave={handleSaveCharacterData} adjustCharacterStats={handleAdjustCharacterStats} />,
        ),
      },
      ...playbookTabs.map(({ id: tabId, label, render }) => ({
        id: tabId,
        label,
        badge:
          tabId === 'invocations' && showInvocationsBadge ? (
            <span className={tabBadgeClass} role="img" aria-label="New Invocation available" title="A new Invocation can be selected" />
          ) : undefined,
        content: render(characterData, handleSaveCharacterData, prosperity),
      })),
    ],
    [
      characterData,
      playbook,
      level,
      playbookOption,
      handleSaveCharacterData,
      handleAdjustCharacterStats,
      insertInstinctNote,
      playbookTabs,
      showInvocationsBadge,
      prosperity,
    ],
  );

  const {
    addTabOpen,
    removeInsert,
    removeInsertHandlers,
    handleOpenAddTab,
    handleCloseAddTab,
    handleCloseRemoveInsert,
    handleConfirmRemoveInsert,
    handleAddInsert,
  } = useInsertTabs(
    character,
    handleSaveCharacterData,
    nonInsertTabs.length,
    useCallback((i: number) => setActiveIndexRef.current(i), []),
  );

  const removal = useRun();
  const { addToast } = useToast();
  // Show the insert's label, not the id saved in CharacterData.inserts: only the label is meant to be read by a player.
  const removeDefinition = removeInsert === null ? undefined : getInsertTab(removeInsert);
  const removeLabel = removeDefinition?.label ?? removeInsert ?? '';
  const removeWarning = removeDefinition?.removeWarning ?? '';
  const handleRemoveInsert = async () => {
    const removed = await removal.run(handleConfirmRemoveInsert);
    if (removed) handleCloseRemoveInsert();
    else addToast('Failed to remove insert. Try again.', 'error');
  };

  const tabs = useMemo(
    () => [
      ...nonInsertTabs,
      ...(characterData?.inserts ?? []).map((insertId) => {
        // An id can outlive its definition — a doc may name an insert this build doesn't have — so
        // fall back to the raw id with an empty, non-removable tab rather than dropping the data.
        const insert = getInsertTab(insertId);
        const label = insert?.label ?? insertId;
        return {
          id: insertId,
          label,
          content: insert ? (
            <>
              <div className="page-tabs__remove">
                <Button variant="ghost" size="sm" onPress={removeInsertHandlers[insert.id]}>
                  Remove {label}
                </Button>
              </div>
              {lazyTab(<insert.Component data={characterData} onSave={handleSaveCharacterData} />)}
            </>
          ) : null,
        };
      }),
    ],
    [nonInsertTabs, characterData, handleSaveCharacterData, removeInsertHandlers],
  );

  const { activeIndex, setActiveIndex: setActiveIndexFn, handleActiveChange: hashHandleActiveChange } = useHashTabs(tabs);
  // Only these tabs have sections in an ArrangeableColumn.
  const canArrange = ['pc-playbook', 'inventory'].includes(tabs[activeIndex]?.id ?? '');
  // Mirror the latest tab setter into a ref (written post-commit, not during
  // render) so the stable badge-dismiss callback at line ~253 can call it.
  useInsertionEffect(() => {
    setActiveIndexRef.current = setActiveIndexFn;
  });

  const handleActiveChange = useCallback(
    (i: number) => {
      hashHandleActiveChange(i);
      // Derive the absolute index from the built tabs array so adding/removing a
      // leading static tab can't silently break badge dismissal.
      const invocationsTabAbsoluteIndex = tabs.findIndex((t) => t.id === 'invocations');
      if (showInvocationsBadge && invocationsTabAbsoluteIndex !== -1 && i === invocationsTabAbsoluteIndex) {
        // Fire-and-forget: badge dismissal is best-effort, losing it on failure is acceptable UX
        handleSaveCharacterData(featurePatch(characterData, { lightbearerInvocationsBadgeDismissedAt: level })).catch(() => {});
      }
    },
    [hashHandleActiveChange, showInvocationsBadge, tabs, handleSaveCharacterData, characterData, level],
  );

  return (
    <CharacterRollContext.Provider value={rollContextValue}>
      <PageLayout
        title={characterName || playbookLabel}
        titleLabel="Edit character name"
        subtitle={characterName ? playbookLabel : undefined}
        icon={<Icon playbookIcon={playbook} />}
        gameId={id}
        nav={nav}
        onSaveTitle={handleSaveCharacterName}
        diceRoller={{ rollerId: character.id, rollerName: characterName || '', onRoll: logRoll }}
      >
        <ScrollToTop sentinelRef={headerRef} />
        <div ref={headerRef} />
        {playbookOption.description && (
          <Text font="serif" size="lg" italic className="character-playbook-description">
            {playbookOption.description}
          </Text>
        )}
        <div className="character-playbook-arrange noprint">
          {/* shortcut: only the button is a premium feature, and it prints the open tab; the browser's own Print menu still prints the sheet (issue #135). */}
          {import.meta.env['VITE_SUPPORTER'] && premium && (
            <Button variant="secondary" size="sm" onPress={() => window.print()}>
              Print / PDF
            </Button>
          )}
          {canArrange && arranging && (
            <Button variant="ghost" size="sm" onPress={resetLayout}>
              Reset layout
            </Button>
          )}
          {canArrange && (
            <Button variant="secondary" size="sm" onPress={() => setArranging((a) => !a)}>
              {arranging ? 'Done arranging' : 'Arrange sections'}
            </Button>
          )}
        </div>
        <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {arrangeStatus}
        </div>
        <ArrangeContext.Provider value={arrange}>
          <PageTabs
            aria-label="Character sections"
            className="mt-2"
            tabs={tabs}
            activeIndex={activeIndex}
            onActiveChange={handleActiveChange}
            onAdd={canAddInsert ? handleOpenAddTab : undefined}
          />
        </ArrangeContext.Provider>
        <SharedNotes notesKey={character.id} html={notesHtml} lock={notesLock} actions={notesActions} />
        {/* Mounted only while open so per-open UI state resets on each open. */}
        {addTabOpen && (
          <AddInsertModal
            open={addTabOpen}
            onClose={handleCloseAddTab}
            onAdd={handleAddInsert}
            existingInserts={characterData?.inserts ?? []}
          />
        )}
        {removeInsert !== null && (
          <ConfirmDialog
            title={`Remove ${removeLabel}?`}
            confirm={removal.busy ? 'Removing…' : 'Remove'}
            keepOpen
            pending={removal.busy}
            onConfirm={handleRemoveInsert}
            onClose={handleCloseRemoveInsert}
          >
            This will remove the <strong>{removeLabel}</strong> tab from this character sheet. {removeWarning}
          </ConfirmDialog>
        )}
      </PageLayout>
    </CharacterRollContext.Provider>
  );
};

const CharacterPlaybookContent = ({
  g,
  id,
  playbook,
  updateCharacterName,
  updateCharacterData,
  adjustCharacterStats,
  logRoll,
  notesActions,
}: {
  g: GameSession;
  id: string;
  playbook: PlaybookType;
  updateCharacterName: (characterId: string, name: string) => Promise<void>;
  updateCharacterData: (characterId: string, data: Partial<CharacterData>, onlyMissing?: boolean) => Promise<void>;
  adjustCharacterStats: (characterId: string, deltas: Partial<Record<AdditiveStat, number>>, guard?: SheetGuard) => Promise<void>;
  logRoll: (roll: LoggedRoll) => Promise<void>;
  notesActions: NotesActions;
}) => {
  const prosperity = g.steading?.prosperity ?? 0;
  const playbookOption = getPlaybook(playbook);
  const character = g.characters.find((c) => c.playbook === playbook);
  const characterName = character?.name?.trim();
  useSiteTitle(
    SITE,
    !playbookOption
      ? undefined
      : !character
        ? 'Character not found'
        : `${characterName ? `${characterName} — ` : ''}${playbookOption.label} Playbook`,
  );

  if (!playbookOption) {
    return (
      <PageLayout simple>
        <div className="character-playbook-centered">
          <Heading as="h2" size="md">
            Playbook not found
          </Heading>
          <Link to={`/game/${id}`} className="btn" data-variant="secondary" data-size="md">
            Back to Game
          </Link>
        </div>
      </PageLayout>
    );
  }

  if (!character) {
    return (
      <PageLayout simple>
        <div className="character-playbook-centered">
          <Heading as="h2" size="md">
            Character not found
          </Heading>
          <Link to={`/game/${id}`} className="btn" data-variant="secondary" data-size="md">
            Back to Game
          </Link>
        </div>
      </PageLayout>
    );
  }

  const nav = buildGameNav(g, id, `/game/${id}/${playbook}`);

  return (
    <CharacterSheet
      // Forces a full remount on character switch: the route only changes the
      // `:playbook` param, so React Router reuses this element in place. Without
      // this key, components with internal state derived from `data` (e.g. the
      // Inventory RepeaterFields) keep the previous character's state and save
      // it back under the new character (see #294).
      key={character.id}
      character={character}
      playbookOption={playbookOption}
      id={id}
      prosperity={prosperity}
      nav={nav}
      updateCharacterName={updateCharacterName}
      updateCharacterData={updateCharacterData}
      adjustCharacterStats={adjustCharacterStats}
      logRoll={logRoll}
      notesHtml={g.notes?.[character.id]}
      notesLock={g.notesLocks?.[character.id]}
      notesActions={notesActions}
      supporterUntil={g.supporterUntil ?? null}
    />
  );
};

export const CharacterPlaybook = () => {
  const { id = '', playbook = '' } = useParams<{ id: string; playbook: string }>();
  const {
    game,
    loading,
    locked,
    error,
    updateCharacterName,
    updateCharacterData,
    adjustCharacterStats,
    logRoll,
    updateNotes,
    claimNotesLock,
    refreshNotesLock,
    releaseNotesLock,
  } = useGame(id);
  const notesActions = useNotesActions({ updateNotes, claimNotesLock, refreshNotesLock, releaseNotesLock });

  return (
    <GameGuard
      gameId={id}
      locked={locked}
      loading={loading}
      error={error}
      game={game}
      errorBackTo={`/game/${id}`}
      errorBackLabel="Back to Game"
    >
      {(g) => (
        <CharacterPlaybookContent
          g={g}
          id={id}
          playbook={playbook as PlaybookType}
          updateCharacterName={updateCharacterName}
          updateCharacterData={updateCharacterData}
          adjustCharacterStats={adjustCharacterStats}
          logRoll={logRoll}
          notesActions={notesActions}
        />
      )}
    </GameGuard>
  );
};
