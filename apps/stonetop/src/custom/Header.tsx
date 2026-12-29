import { useEffect, useRef, useState } from 'react';
import { Button } from '@dice-jar/browser';
import { SITE_BANNER } from '@/lib/siteBanner';
import { useColorScheme } from '@/lib/useColorScheme';
import { Icon } from '@/ui/Icon/Icon';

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
        <Icon name="moon" size="small" data-active={!light || undefined} />
        <input
          type="checkbox"
          role="switch"
          className="scheme__switch"
          aria-label={light ? 'Switch to dark mode' : 'Switch to light mode'}
          checked={light}
          onChange={toggle}
        />
        <Icon name="sun" size="small" data-active={light || undefined} />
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
        <Button
          className="to-top"
          icon={<Icon name="chevron-up" />}
          aria-label="Scroll to top"
          onPress={() => window.scrollTo({ top: 0 })}
        />
      )}
    </span>
  );
}
