import { useEffect, useRef, useState } from 'react';
import { Dice, type SectionProps } from '@dice-jar/app';
import { freeRoll } from '@dice-jar/app/freeRoll';
import { Icon } from '@/ui/Icon/Icon';

/** The dice of Hearthfire wait at the edge of the screen, so that they are in reach from every part of a long page. */
export function DiceDrawer({ act }: Pick<SectionProps<unknown>, 'act'>) {
  const [open, setOpen] = useState(false);
  const tab = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector('input')?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      tab.current?.focus();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open]);
  return (
    <div className="drawer" data-open={open || undefined}>
      <button
        ref={tab}
        type="button"
        className="drawer__tab"
        aria-expanded={open}
        aria-controls="dice-drawer"
        onClick={() => setOpen((was) => !was)}
      >
        <Icon name="dice" size="small" />
        <span className="drawer__label">Dice</span>
      </button>
      <div ref={panel} id="dice-drawer" className="drawer__panel">
        <Dice read={freeRoll} act={act} />
      </div>
    </div>
  );
}
