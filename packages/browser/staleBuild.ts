const KEY = 'reloaded-for-new-build';
const WINDOW_MS = 10_000;

// Chrome, Firefox and Safari word a failed dynamic import differently.
const STALE_CHUNK = /dynamically imported module|Importing a module script failed/i;
export const isStaleChunk = (e: unknown) => e instanceof Error && STALE_CHUNK.test(e.message);

/**
 * After a deploy the hashed files an open tab still asks for are gone. Reload once to pick up the new build.
 * Returns false (and does nothing) if it already reloaded in the last few seconds, so a genuinely broken
 * deploy shows its error instead of looping.
 */
export function reloadForNewBuild(reload = () => location.reload(), now = Date.now()): boolean {
  // Without a connection a reload loses the page, and the file did not come because of the connection.
  if (!navigator.onLine) return false;
  // window.name survives a reload and, unlike sessionStorage, can't be blocked or full, so the cooldown always holds.
  const last = window.name.startsWith(`${KEY}=`) ? Number(window.name.slice(KEY.length + 1)) : 0;
  if (now - last < WINDOW_MS) return false;
  window.name = `${KEY}=${now}`;
  reload();
  return true;
}

/** Call once at startup: Vite fires this when a lazily loaded file is missing, which after a deploy means this tab is running an old build. */
export const reloadOnMissingChunk = () =>
  addEventListener('vite:preloadError', (e) => {
    if (reloadForNewBuild()) e.preventDefault();
  });
