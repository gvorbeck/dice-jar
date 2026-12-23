/**
 * Leaves the focused box as soon as the browser starts to leave the page. Many boxes save on blur, and `pagehide` is too
 * late for a write to reach the database's local copy. Call once at startup, before any save hook listens.
 */
export const blurOnLeave = () =>
  addEventListener('beforeunload', () => (document.activeElement as HTMLElement | null)?.blur(), { capture: true });
