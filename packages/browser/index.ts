/** localStorage that never throws (private mode, storage blocked): reads give null and `set` says whether it stuck. */
export const store = {
  get: (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
      return true;
    } catch {
      return false;
    }
  },
  remove: (k: string) => {
    try {
      localStorage.removeItem(k);
    } catch {
      /* storage blocked */
    }
  },
};

/** Saves `data` to the visitor's downloads as a JSON file. */
export const downloadJson = (name: string, data: unknown) => downloadText(name, JSON.stringify(data, null, 2), 'application/json');

/** Saves `text` to the visitor's downloads as a file of MIME `type`. */
export function downloadText(name: string, text: string, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.appendChild(a); // some browsers ignore a click on a detached link
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000); // revoking in the same tick can cancel the download
}

/** Game IDs this browser opened, newest first, kept under `key` so a landing page can offer a way back in. */
export const recentIds = (key: string): string[] => {
  try {
    const v = JSON.parse(store.get(key) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
};
export const rememberId = (key: string, id: string) => {
  store.set(key, JSON.stringify([id, ...recentIds(key).filter((x) => x !== id)].slice(0, 5)));
};

export { ErrorBoundary } from './ErrorBoundary';
export { DiceJarFooter } from './DiceJarFooter';
export { GlobalAlerts, parseAlerts, type Alert } from './GlobalAlerts';
export { ConfirmDialog } from './ConfirmDialog';
export { Modal } from './Modal';
export { EmptyState, ErrorNote, Hint, Loading, SubList } from './states';
export { Button, type ButtonProps } from './Button';
export { Field, NumField } from './Field';
export { Tabs, TabList, Tab, TabPanels, TabPanel } from './Tabs';
export { CopyButton, copyLabel, copyNote, useCopy, type CopyState } from './copy';
export { SkipLink, useFocusMain } from './focus';
export { useSiteTitle, type Site } from './useSiteTitle';
export { saveText, type SaveState } from './saveText';
export { useSub, useLoad, type Sub } from './useSub';
export { useWriteStatus } from './useWriteStatus';
export { useSheetEdits } from './useSheetEdits';
export { useSaveState } from './useSaveState';
export { useFocusAfterRemoval, useSlow, rollTime } from './gamePage';
export { useRun } from './useRun';
export { useJsonPicker } from './useJsonPicker';
export { GameBackup } from './GameBackup';
export { useDebouncedSave, SAVE_ERROR_MESSAGE, INVALID_WRITE_MESSAGE } from './useDebouncedSave';
export { useDebouncedTextField } from './useDebouncedTextField';
export { useFirestoreSync } from './useFirestoreSync';
export { useLatest } from './useLatest';
export { useDeleteIfLeftBlank } from './useDeleteIfLeftBlank';
export { useOlderPages } from './useOlderPages';
export {
  ToastProvider,
  useToast,
  useToastOptional,
  type ToastAction,
  type ToastEntryProps,
  type ToastItem,
  type ToastVariant,
} from './toast';
export { Check } from './Check';
export { Choice, RadioGroup } from './Choice';
export { StepNav } from './StepNav';
export { StepMark } from './StepMark';
export { Counter } from './Counter';
export { Select, type SelectGroup, type SelectOption } from './Select';
export { ToastEntry } from './ToastEntry';
export { Tooltip, type TooltipProps } from './Tooltip';
export { useUndoToast } from './useUndoToast';
export { useUndoableRemove } from './useUndoableRemove';
