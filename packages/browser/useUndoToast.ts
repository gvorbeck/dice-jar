import { useCallback, useEffect, useRef } from 'react';
import { useToast } from './toast';

/**
 * Shows a toast with an Undo button. Leaving the screen closes it, since an Undo for something that's gone
 * (another character's sheet) would write to the wrong place.
 */
export const useUndoToast = () => {
  const { addToast, dismissToast } = useToast();
  const open = useRef(new Set<string>());

  useEffect(() => {
    const pending = open.current;
    return () => pending.forEach(dismissToast);
  }, [dismissToast]);

  return useCallback(
    (message: string, onUndo: () => void) => {
      open.current.add(addToast(message, 'info', true, { label: 'Undo', onPress: onUndo }));
    },
    [addToast],
  );
};
