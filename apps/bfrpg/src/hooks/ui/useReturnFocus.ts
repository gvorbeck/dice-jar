import { useEffect, useRef } from 'react';

/** Puts focus back on the button that opened an editor, when the keyboard closed it. */
export function useReturnFocus(isEditing: boolean) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const wanted = useRef(false);
  useEffect(() => {
    if (isEditing || !wanted.current) return;
    wanted.current = false;
    buttonRef.current?.focus();
  }, [isEditing]);
  return { buttonRef, returnFocus: () => void (wanted.current = true) };
}
