import { Button } from '@dice-jar/browser';
import { Icon } from '../Icon/Icon';
import { createContext, useContext, type ReactNode } from 'react';
import type { PressEvent } from 'react-aria-components';
import { flushSync } from 'react-dom';
import type { useSectionLayout } from '@/lib/useSectionLayout';

import { Text } from '../Text/Text';

type Arrange = ReturnType<typeof useSectionLayout> & { arranging: boolean; announce: (message: string) => void };

/** The page's saved section order, whether the person is arranging it now, and the page's live region. Outside a provider, columns keep their default order. */
export const ArrangeContext = createContext<Arrange | null>(null);

interface ArrangeableColumnProps {
  /** Unique within the page: names this column in the saved layout. */
  id: string;
  items: { key: string; label: string; node: ReactNode }[];
}

/**
 * Sections in one column, in the order this person chose. While arranging, each section gets move up/down buttons.
 * shortcut: buttons only, no drag; React Aria's drag-and-drop needs a GridList, which takes over the arrow keys and typing the sections' own inputs need.
 */
export const ArrangeableColumn = ({ id, items }: ArrangeableColumnProps) => {
  const arrange = useContext(ArrangeContext);
  const defaults = items.map((i) => i.key);
  const keys = arrange ? arrange.order(id, defaults) : defaults;
  const byKey = new Map(items.map((i) => [i.key, i]));
  const showControls = !!arrange?.arranging && items.length > 1;

  const move = (event: PressEvent, key: string, label: string, delta: -1 | 1) => {
    const [up, down] = (event.target as HTMLElement).parentElement!.querySelectorAll('button');
    flushSync(() => arrange!.move(id, defaults, key, delta));
    arrange!.announce(`${label} moved to position ${keys.indexOf(key) + delta + 1} of ${keys.length}.`);
    // The pressed button is disabled once the section reaches an end, and reordering can drop focus: keep it in this section.
    const pressed = delta < 0 ? up : down;
    (pressed?.disabled ? (delta < 0 ? down : up) : pressed)?.focus();
  };

  return keys.map((key, i) => {
    const { label, node } = byKey.get(key)!;
    // Always the same wrapper, so toggling arranging never remounts a section and loses its state.
    return (
      <div key={key} className={showControls ? 'arrangeable-item' : undefined}>
        {showControls && (
          <div className="arrangeable-item__controls">
            <Text size="sm" color="muted">
              {label}
            </Text>
            <Button
              variant="ghost"
              icon={<Icon name="chevron-up" size="small" />}
              size="sm"
              aria-label={`Move ${label} up`}
              disabled={i === 0}
              onPress={(e) => move(e, key, label, -1)}
            />
            <Button
              variant="ghost"
              icon={<Icon name="chevron-down" size="small" />}
              size="sm"
              aria-label={`Move ${label} down`}
              disabled={i === keys.length - 1}
              onPress={(e) => move(e, key, label, 1)}
            />
          </div>
        )}
        {node}
      </div>
    );
  });
};
