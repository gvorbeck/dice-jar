/** Where a sheet's saves are: '' before the first edit and after a failed save, which the page reports on its own. */
export type SaveState = '' | 'saving' | 'saved';

/** The words a page shows for a SaveState. Each app sets the case and where the words go. */
export const saveText = (s: SaveState) => (s === 'saving' ? 'Saving…' : s === 'saved' ? 'Saved' : '');
