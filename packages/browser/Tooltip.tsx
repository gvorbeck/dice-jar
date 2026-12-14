import type { ReactElement, ReactNode } from 'react';
import { Focusable, OverlayArrow, Tooltip as AriaTooltip, TooltipTrigger } from 'react-aria-components';

type Side = 'top' | 'bottom' | 'left' | 'right';

interface BaseProps {
  side?: Side;
  /** The trigger. It must take focus, pass its ref and props on, and be a real DOM element, or use `plain`. */
  children: ReactElement;
}

interface PlainProps {
  /** Wrap non-interactive content (an icon) in a focusable image named by the tooltip. */
  plain: true;
  content: string;
  /** Keep the wrapper out of the tab order. */
  noTabStop?: boolean;
  /** Hide the wrapper but keep its space. */
  hidden?: boolean;
  /** Added to the wrapper. */
  className?: string;
}

interface OwnProps {
  plain?: false;
  content: ReactNode;
}

export type TooltipProps = BaseProps & (PlainProps | OwnProps);

/**
 * A tooltip that opens on hover and keyboard focus, flips at the screen edge and closes on Escape (React Aria does the work).
 * Classes: `.tooltip` (with `data-placement`, `data-entering` and `data-exiting`), `.tooltip__arrow` (holds an svg arrow pointing down; the
 * app rotates it per `data-placement`) and, with `plain`, `.tooltip__wrapper`. An empty `content` shows no tooltip.
 */
export const Tooltip = (props: TooltipProps) => {
  const { content, side = 'top', children } = props;
  if (!content || (typeof content === 'string' && !content.trim())) return children;
  return (
    <TooltipTrigger delay={0} closeDelay={100}>
      <Focusable excludeFromTabOrder={props.plain === true && props.noTabStop === true}>
        {props.plain ? (
          <span
            role="img"
            aria-label={props.content}
            className={props.className ? `tooltip__wrapper ${props.className}` : 'tooltip__wrapper'}
            data-hidden={props.hidden || undefined}
          >
            {children}
          </span>
        ) : (
          children
        )}
      </Focusable>
      <AriaTooltip placement={side} offset={8} className="tooltip">
        <OverlayArrow className="tooltip__arrow">
          <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true">
            <path d="M0 0 L4 4 L8 0" />
          </svg>
        </OverlayArrow>
        {content}
      </AriaTooltip>
    </TooltipTrigger>
  );
};
