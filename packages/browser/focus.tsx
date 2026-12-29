import { useEffect, type MouseEvent } from 'react';

/** First tab stop: jumps past the header to the page's <main id="main" tabIndex={-1}>. */
export const SkipLink = ({ className }: { className?: string }) => {
  const handleClick = (e: MouseEvent) => {
    e.preventDefault(); // a hash change would trip routers that read the hash
    document.getElementById('main')?.focus();
  };
  return (
    <a className={className} href="#main" onClick={handleClick}>
      Skip to content
    </a>
  );
};

let firstView = true;
/** After in-app navigation, focus the new view's <main id="main"> so keyboard and screen-reader users start there. The first page load keeps the browser's own focus. */
export const useFocusMain = () =>
  useEffect(() => {
    if (firstView) {
      setTimeout(() => (firstView = false)); // not now: StrictMode replays this effect at once, and that is still the first view
      return;
    }
    window.scrollTo(0, 0); // the focus alone stops at the top of <main>, with the header out of sight
    document.getElementById('main')?.focus({ preventScroll: true });
  }, []);
