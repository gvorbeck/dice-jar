import { useMemo, useRef } from 'react';
import { useHashTabs } from '@/lib/useHashTabs';
import { useParams } from 'react-router-dom';
import { gameUrl } from '@dice-jar/game-id';
import { useSiteTitle } from '@dice-jar/browser';
import { SITE } from '@/lib/site';
import { useGame } from '@/lib/useGame';
import { useNotesActions } from '@/lib/useNotesActions';
import { SharedNotes, type NotesActions } from '@/playbook/SharedNotes/SharedNotes';
import { ScrollToTop, PageTabs, PlaybookColumns } from '@/ui';
import { PageLayout } from '@/ui/PageLayout/PageLayout';
import { buildGameNav } from '@/ui/PageHeader/gameNav';
import { PlaybookSection } from '@/playbook/PlaybookSection';
import {
  CoreLoop,
  GmMoves,
  Principles,
  DamageAndDebilities,
  ContentSection,
  ThreatGuide,
  ThreatManager,
  IWonder,
  Expeditions,
  Sites,
  Discoveries,
  Hazards,
  Monsters,
  NPCs,
  Followers,
  Homefront,
  FlowOfPlay,
  MoveSearch,
} from '@/gm-playbook/sections';
import { GameGuard } from '@/ui/GameGuard/GameGuard';
import { DEFAULT_GAME_NAME } from '@/lib/constants';
import type { ContentLists, GameSession, LoggedRoll, Threat } from '@/model';

// One empty list for every render, so a game with no threats does not rebuild the tabs.
const NO_THREATS: Threat[] = [];

const ReferenceTabContent = () => (
  <PlaybookColumns
    left={
      <>
        <PlaybookSection title="The Core Loop" collapsible>
          <CoreLoop />
        </PlaybookSection>
        <PlaybookSection title="GM Moves" collapsible>
          <GmMoves />
        </PlaybookSection>
        <PlaybookSection title="Threats" collapsible>
          <ThreatGuide />
        </PlaybookSection>
      </>
    }
    right={
      <>
        <PlaybookSection title="Principles" collapsible>
          <Principles />
        </PlaybookSection>
        <PlaybookSection title="Damage & Debilities" collapsible>
          <DamageAndDebilities />
        </PlaybookSection>
      </>
    }
  />
);

const WorldTabContent = () => (
  <PlaybookColumns
    left={
      <>
        <PlaybookSection title="Expeditions" collapsible>
          <Expeditions />
        </PlaybookSection>
        <PlaybookSection title="Sites" collapsible>
          <Sites />
        </PlaybookSection>
        <PlaybookSection title="Discoveries" collapsible>
          <Discoveries />
        </PlaybookSection>
        <PlaybookSection title="Hazards" collapsible>
          <Hazards />
        </PlaybookSection>
        <PlaybookSection title="Homefront" collapsible>
          <Homefront />
        </PlaybookSection>
      </>
    }
    right={
      <>
        <PlaybookSection title="Monsters" collapsible>
          <Monsters />
        </PlaybookSection>
        <PlaybookSection title="NPCs" collapsible>
          <NPCs />
        </PlaybookSection>
        <PlaybookSection title="Followers" collapsible>
          <Followers />
        </PlaybookSection>
      </>
    }
  />
);

interface GmPlaybookContentProps {
  g: GameSession;
  id: string;
  updateContent: (field: keyof ContentLists, value: string) => Promise<void>;
  updateIWonder: (value: string) => Promise<void>;
  logRoll: (roll: LoggedRoll) => Promise<void>;
  notesActions: NotesActions;
  threatActions: Pick<ReturnType<typeof useGame>, 'addThreat' | 'updateThreat' | 'removeThreat'>;
}

const GmPlaybookContent = ({ g, id, updateContent, updateIWonder, logRoll, notesActions, threatActions }: GmPlaybookContentProps) => {
  const { addThreat, updateThreat, removeThreat } = threatActions;
  const threats = g.threatList ?? NO_THREATS;
  const headerRef = useRef<HTMLDivElement>(null);
  const gameName = g.name || DEFAULT_GAME_NAME;
  useSiteTitle(SITE, `GM Playbook — ${gameName}`);

  const tabs = useMemo(
    () => [
      {
        id: 'reference',
        label: 'Reference',
        content: <ReferenceTabContent />,
      },
      {
        id: 'session',
        label: 'Session',
        content: (
          <PlaybookColumns
            left={
              <>
                <PlaybookSection title="Flow of Play" collapsible>
                  <FlowOfPlay />
                </PlaybookSection>
              </>
            }
            right={
              <>
                <PlaybookSection title="I Wonder…" collapsible>
                  <IWonder value={g.iWonder ?? ''} onSave={updateIWonder} />
                </PlaybookSection>
                <PlaybookSection title="Content" collapsible>
                  <ContentSection content={g.content} onSave={updateContent} />
                </PlaybookSection>
              </>
            }
          />
        ),
      },
      {
        id: 'threats',
        label: 'Threats',
        content: <ThreatManager threats={threats} onAdd={addThreat} onUpdate={updateThreat} onRemove={removeThreat} />,
      },
      {
        id: 'world',
        label: 'World',
        content: <WorldTabContent />,
      },
      {
        id: 'move-search',
        label: 'Move Search',
        content: <MoveSearch />,
      },
    ],
    [g.content, g.iWonder, updateContent, updateIWonder, threats, addThreat, updateThreat, removeThreat],
  );

  const { activeIndex, handleActiveChange } = useHashTabs(tabs);
  const nav = buildGameNav(g, id, `${gameUrl(id)}/gm`);

  return (
    <PageLayout title="GM Playbook" gameId={id} nav={nav} diceRoller={{ rollerId: 'gm', rollerName: 'GM', onRoll: logRoll }}>
      <ScrollToTop sentinelRef={headerRef} />
      <div ref={headerRef} />
      <PageTabs
        aria-label="GM Playbook sections"
        className="gm-playbook-tabs"
        tabs={tabs}
        activeIndex={activeIndex}
        onActiveChange={handleActiveChange}
      />
      <SharedNotes
        notesKey="gm"
        html={g.notes?.['gm']}
        lock={g.notesLocks?.['gm']}
        actions={notesActions}
        warning="Everyone in this game can see these notes. Keep secrets somewhere else."
      />
    </PageLayout>
  );
};

export const GmPlaybook = () => {
  const { gameId: id = '' } = useParams();
  const {
    game,
    loading,
    locked,
    error,
    updateContent,
    updateIWonder,
    logRoll,
    updateNotes,
    claimNotesLock,
    refreshNotesLock,
    releaseNotesLock,
    addThreat,
    updateThreat,
    removeThreat,
  } = useGame(id);
  const threatActions = useMemo(() => ({ addThreat, updateThreat, removeThreat }), [addThreat, updateThreat, removeThreat]);
  const notesActions = useNotesActions({ updateNotes, claimNotesLock, refreshNotesLock, releaseNotesLock });

  return (
    <GameGuard
      gameId={id}
      locked={locked}
      loading={loading}
      error={error}
      game={game}
      errorBackTo={gameUrl(id)}
      errorBackLabel="Back to Game"
    >
      {(g) => (
        <GmPlaybookContent
          g={g}
          id={id}
          updateContent={updateContent}
          updateIWonder={updateIWonder}
          logRoll={logRoll}
          notesActions={notesActions}
          threatActions={threatActions}
        />
      )}
    </GameGuard>
  );
};
