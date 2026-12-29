import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export type ToastVariant = 'error' | 'info' | 'success';

/** A button on a toast, e.g. Undo. Pressing it runs `onPress` once, then closes the toast. */
export interface ToastAction {
  label: string;
  onPress: () => void;
}

export interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
  exiting: boolean;
  action?: ToastAction;
}

/** What an app's toast component gets: it draws the toast; the provider owns timing, dedupe and announcements. */
export interface ToastEntryProps {
  item: ToastItem;
  onDismiss: (id: string) => void;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  /** Call this from the action's button: it runs the action once and closes the toast. */
  onAction: (id: string) => void;
}

interface ToastContextValue {
  // `repeat` shows the toast even while the same text is up, for news that happens again (a dice result) rather than a lasting condition.
  // A toast with an `action` always shows, since each one undoes something different. Returns the toast's id.
  addToast: (message: string, variant?: ToastVariant, repeat?: boolean, action?: ToastAction) => string;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const useToast = (): ToastContextValue => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
};

/** For shared hooks that may render outside a ToastProvider (e.g. in bare renderHook tests). */
export const useToastOptional = (): ToastContextValue | null => useContext(ToastContext);

const AUTO_DISMISS_MS = 5000;
const ACTION_DISMISS_MS = 10000; // long enough to notice a mistake and reach the button
const EXIT_DURATION_MS = 200; // matches the app's exit animation

/**
 * Notifications for the whole app, drawn by the app's own `Entry`. The app styles `.toast-region` (where they stack) and
 * `.toast-announcer` (visually hidden). Errors announce through the Entry's role="alert"; info and success through the announcer.
 */
export const ToastProvider = ({ children, Entry }: { children: ReactNode; Entry: ComponentType<ToastEntryProps> }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  // Mounted once up front: a live region added to the DOM together with its text isn't reliably announced.
  const [announcement, setAnnouncement] = useState('');
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  // `variant:message` per visible toast, so repeats (one failed save per field while offline) don't stack.
  const visibleKeys = useRef<Map<string, string>>(new Map());
  // Actions still waiting to be pressed; deleting one on press makes a second press do nothing.
  const actions = useRef<Map<string, ToastAction>>(new Map());

  // The provider's cleanup runs before its children's, so a child closing its toast on the way out would start a timer nobody clears.
  const mounted = useRef(true);

  const startExit = useCallback((id: string) => {
    if (!mounted.current) return;
    visibleKeys.current.delete(id);
    actions.current.delete(id);
    // The action is spent once a toast leaves, so no Entry draws its button through the exit animation.
    setToasts((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const { action: _spent, ...rest } = t;
        return { ...rest, exiting: true };
      }),
    );
    const removeTimer = setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
      timers.current.delete(id);
    }, EXIT_DURATION_MS);
    timers.current.set(id, removeTimer);
  }, []);

  const restartTimer = useCallback(
    (id: string) => {
      const existing = timers.current.get(id);
      if (existing) clearTimeout(existing);
      timers.current.set(
        id,
        setTimeout(() => startExit(id), actions.current.has(id) ? ACTION_DISMISS_MS : AUTO_DISMISS_MS),
      );
    },
    [startExit],
  );

  const addToast = useCallback(
    (message: string, variant: ToastVariant = 'info', repeat = false, action?: ToastAction) => {
      const dedupeKey = `${variant}:${message}`;
      if (!repeat && !action)
        for (const [existingId, key] of visibleKeys.current) {
          // Same message already showing: keep it up while the condition lasts, without stacking.
          if (key === dedupeKey) {
            restartTimer(existingId);
            return existingId;
          }
        }
      const id = crypto.randomUUID();
      visibleKeys.current.set(id, dedupeKey);
      if (action) actions.current.set(id, action);
      setToasts((prev) => [...prev, { id, message, variant, exiting: false, ...(action && { action }) }]);
      restartTimer(id);
      // A repeated message still changes the text, so screen readers announce it again.
      if (variant !== 'error') setAnnouncement((prev) => (prev === message ? `${message} ` : message));
      return id;
    },
    [restartTimer],
  );

  const dismiss = useCallback(
    (id: string) => {
      if (!visibleKeys.current.has(id)) return; // already leaving, or gone
      const existing = timers.current.get(id);
      if (existing) clearTimeout(existing);
      startExit(id);
    },
    [startExit],
  );

  const act = useCallback(
    (id: string) => {
      const action = actions.current.get(id);
      actions.current.delete(id);
      action?.onPress();
      dismiss(id);
    },
    [dismiss],
  );

  // WCAG 2.2.1: hovering or focusing a toast stops its countdown. An exiting toast's timer is its removal, so it is left alone.
  const pause = useCallback((id: string) => {
    if (!visibleKeys.current.has(id)) return;
    const existing = timers.current.get(id);
    if (existing) clearTimeout(existing);
  }, []);
  const resume = useCallback((id: string) => void (visibleKeys.current.has(id) && restartTimer(id)), [restartTimer]);

  useEffect(() => {
    mounted.current = true; // StrictMode runs the cleanup once, then the effect again
    const pending = timers.current;
    return () => {
      mounted.current = false;
      pending.forEach(clearTimeout);
    };
  }, []);

  // Stable, so components that only add toasts don't redraw whenever one comes or goes.
  const value = useMemo(() => ({ addToast, dismissToast: dismiss }), [addToast, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {createPortal(
        <>
          <div role="status" aria-live="polite" aria-atomic="true" className="toast-announcer">
            {announcement}
          </div>
          {/* The attribute tells React Aria to leave toasts usable while a modal is open. */}
          {toasts.length > 0 && (
            <div role="region" className="toast-region" aria-label="Notifications" data-react-aria-top-layer>
              {toasts.map((item) => (
                <Entry key={item.id} item={item} onDismiss={dismiss} onPause={pause} onResume={resume} onAction={act} />
              ))}
            </div>
          )}
        </>,
        document.body,
      )}
    </ToastContext.Provider>
  );
};
