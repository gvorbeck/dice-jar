import { Tooltip } from '@dice-jar/browser';
import { Icon, type IconName } from '@/components/ui/core/display/Icon';
import type { ReactNode } from 'react';
import { cn } from '@dice-jar/cn';
import './InfoTooltip.css';
import './Tooltip.css';

interface InfoTooltipProps {
  /** The content to show in the tooltip */
  content: string | ReactNode;
  /** Additional CSS classes for the wrapper */
  className?: string;
  /** Icon name to display */
  iconName?: IconName;
  /** Icon size */
  iconSize?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  /** Whether to disable the tooltip */
  disabled?: boolean;
  /** Accessible label for screen readers */
  ariaLabel?: string;
}

/**
 * InfoTooltip component that displays an info icon with a tooltip
 * Provides better accessibility than the previous version
 * Allows customization of icon and positioning
 */
export default function InfoTooltip({
  content,
  className,
  iconName = 'info-question',
  iconSize = 'sm',
  disabled = false,
  ariaLabel = 'More information',
}: InfoTooltipProps) {
  const finalIconClassName = cn('info-tip__icon', className);

  const trigger = (
    <div role="button" tabIndex={0} aria-label={ariaLabel} className="info-tip">
      <Icon
        name={iconName}
        size={iconSize}
        className={finalIconClassName}
        title={ariaLabel} // Fallback for older browsers
      />
    </div>
  );
  return disabled ? trigger : <Tooltip content={content}>{trigger}</Tooltip>;
}
