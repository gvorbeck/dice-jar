import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ErrorNote, Hint, Loading } from '@dice-jar/browser';
import { Row, useGameDoc, type SectionProps } from '@dice-jar/app';
import * as store from '@/lib/notes';
import { Icon } from '@/ui/Icon/Icon';
import type { NotesLock } from '@/model';
import type { Sheet } from '../character';
import { part } from '../part';

// The editor is heavy, so it has its own file.
const NotesEditor = part(() => import('./NotesEditor').then((m) => ({ default: m.NotesEditor })));

/** The notes of one page. One tab types at a time, and the others see "Someone is typing…". They are in the game document, not in the record. */
function Notes({ name }: { name: string }) {
  const { gameId = '' } = useParams();
  const game = useGameDoc();
  const notes = game?.['notes'] as Record<string, string> | undefined;
  const locks = game?.['notesLocks'] as Record<string, NotesLock> | undefined;
  const [failed, setFailed] = useState(false);
  const actions = useMemo(() => {
    const report = async <T,>(work: Promise<T>) => {
      try {
        const done = await work;
        setFailed(false);
        return done;
      } catch (error) {
        setFailed(true);
        throw error; // the lock keeps the text, and tries again
      }
    };
    return {
      save: (html: string) => report(store.saveNotes(gameId, name, html)),
      claim: (quiet?: boolean) => (quiet ? store.claimNotes(gameId, name) : report(store.claimNotes(gameId, name))),
      refresh: () => store.refreshNotes(gameId, name),
      release: (html: string) => report(store.releaseNotes(gameId, name, html)),
    };
  }, [gameId, name]);
  if (!game) return <Loading what="notes" />; // text typed into an empty editor would replace the stored notes
  return (
    <>
      <NotesEditor
        html={notes?.[name] ?? ''}
        lock={locks?.[name]}
        label="Notes"
        onSave={actions.save}
        onClaim={actions.claim}
        onRefresh={actions.refresh}
        onRelease={actions.release}
      />
      <ErrorNote>{failed && 'The notes are not saved. Check your connection.'}</ErrorNote>
    </>
  );
}

export const CharacterNotes = ({ record }: SectionProps<Sheet>) => <Notes name={record.id} />;
export const SteadingNotes = () => <Notes name="steading" />;
export const GmNotes = () => (
  <>
    <Row className="warning">
      <Icon name="warning" size="small" />
      <Hint>Everyone in this game can see these notes. Keep secrets somewhere else.</Hint>
    </Row>
    <Notes name="gm" />
  </>
);
