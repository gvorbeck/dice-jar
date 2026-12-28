import { EmptyState, Hint } from '@dice-jar/browser';

/**
 * Placeholder for the shared notes. The file of today is `playbook/SharedNotes/SharedNotes.tsx`.
 * Controls: the text editor and the lock, which one player holds while they type.
 * The key of the notes is the ID of the character, `steading` or `gm`.
 */
const Notes = () => <EmptyState>Notes with a lock: a later part.</EmptyState>;
export default Notes;

export const GmNotes = () => (
  <>
    <Hint>Everyone in this game can see these notes. Keep secrets somewhere else.</Hint>
    <Notes />
  </>
);
