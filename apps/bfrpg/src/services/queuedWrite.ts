/**
 * A Firestore write settles only when the server has it, so offline it never does. Offline the write is queued and the page goes on.
 * shortcut: a queued write the rules refuse only reaches the console (the live listener puts the old value back); add a toast if players hit it.
 */
export const queuedWrite = (write: Promise<unknown>): Promise<unknown> => {
  const queued = () => {
    write.catch((error: unknown) => console.error('A queued write failed:', error));
  };
  if (!navigator.onLine) return Promise.resolve(queued());
  return new Promise((resolve, reject) => {
    const offline = () => resolve(queued());
    window.addEventListener('offline', offline);
    write.then(resolve, reject).finally(() => window.removeEventListener('offline', offline));
  });
};
