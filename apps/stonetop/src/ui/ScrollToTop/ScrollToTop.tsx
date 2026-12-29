import { useState, useEffect } from 'react';
import { Icon } from '../Icon/Icon';

interface ScrollToTopProps {
  sentinelRef: React.RefObject<HTMLDivElement | null>;
}

export const ScrollToTop = ({ sentinelRef }: ScrollToTopProps) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(([entry]) => setVisible(!entry!.isIntersecting), { threshold: 0 });

    observer.observe(el);
    return () => observer.disconnect();
  }, [sentinelRef]);

  const scrollToTop = () => {
    // Respect reduced-motion: jump instantly rather than animate (WCAG 2.3.3).
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  };

  return (
    <button
      className="scroll-to-top-btn field-focus-visible"
      data-visible={visible || undefined}
      onClick={scrollToTop}
      aria-label="Scroll to top"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
    >
      <Icon name="chevron-up" size="medium" />
    </button>
  );
};
