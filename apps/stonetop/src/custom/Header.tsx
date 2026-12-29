import { useEffect, useRef, useState } from 'react';
import { Glyph } from '@dice-jar/app';
import { Button } from '@dice-jar/browser';
import { SITE_BANNER } from '@/lib/siteBanner';
import { useColorScheme } from '@/lib/useColorScheme';

// The header is in the first download of every page, so it does not take its drawings from the icons of the sheet.
const SUN =
  'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 2v3m0 14v3M4.22 4.22l2.12 2.12m11.32 11.32 2.12 2.12M2 12h3m14 0h3M4.22 19.78l2.12-2.12M17.66 6.34l2.12-2.12';
const Drawing = ({ active, d }: { active: boolean; d: string }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" data-active={active || undefined}>
    <path d={d} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** The news line above the header of every page, and the switch between dark and light. */
export function Header() {
  const { scheme, toggle } = useColorScheme();
  const light = scheme === 'light';
  return (
    <>
      {SITE_BANNER && (
        <p className="banner" role="status">
          {SITE_BANNER}
        </p>
      )}
      <label className="scheme">
        <Drawing active={!light} d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        <input
          type="checkbox"
          role="switch"
          className="scheme__switch"
          aria-label={light ? 'Switch to dark mode' : 'Switch to light mode'}
          checked={light}
          onChange={toggle}
        />
        <Drawing active={light} d={SUN} />
      </label>
      <ToTop />
    </>
  );
}

/** Back to the top of a long page. It shows when the header is out of sight. */
function ToTop() {
  const mark = useRef<HTMLSpanElement>(null);
  const [away, setAway] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setAway(!entry!.isIntersecting));
    observer.observe(mark.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <span ref={mark}>
      {away && (
        <Button className="to-top" icon={<Glyph name="chevron" />} aria-label="Scroll to top" onPress={() => window.scrollTo({ top: 0 })} />
      )}
    </span>
  );
}
