import { Button, Tooltip } from '@dice-jar/browser';
import { useState, useCallback } from 'react';
import { Heading, Icon, Text } from '@/ui';

const DEFAULT_WARN_TEXT = 'This section has unresolved choices — select an option to complete it.';

interface PlaybookSectionProps {
  title: string;
  choose?: number;
  chooseNote?: string | undefined;
  warn?: boolean;
  warnText?: string;
  collapsible?: boolean;
  defaultOpen?: boolean;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  forceChildren?: boolean;
  overrideNote?: string | undefined;
  children?: React.ReactNode;
}

export const PlaybookSection = ({
  title,
  choose,
  chooseNote,
  warn,
  warnText = DEFAULT_WARN_TEXT,
  collapsible,
  defaultOpen = true,
  isCollapsed,
  onToggleCollapse,
  forceChildren,
  overrideNote,
  children,
}: PlaybookSectionProps) => {
  const isUncontrolled = collapsible && !onToggleCollapse;
  const [selfOpen, setSelfOpen] = useState(defaultOpen);

  const handleSelfToggle = useCallback(() => setSelfOpen((v) => !v), []);

  const collapsed = isUncontrolled ? !selfOpen : !!isCollapsed;
  const handleToggle = isUncontrolled ? handleSelfToggle : onToggleCollapse;

  const showCollapse = collapsible && !overrideNote;
  const hideWarn = !warn || !!overrideNote;

  return (
    <section className="playbook-section" data-override={!!overrideNote || undefined}>
      <div className="playbook-section__header">
        <Heading as="h3" size="label" className="playbook-section__title">
          {title}
          {(choose !== undefined || chooseNote) && (
            <Text as="span" className="playbook-section__title-choose" data-hidden={hideWarn || undefined}>
              {choose !== undefined ? `(Choose ${choose}${chooseNote ? `, ${chooseNote}` : ''})` : `(${chooseNote})`}
            </Text>
          )}
          <Tooltip content={warnText} side="top" plain noTabStop={hideWarn} hidden={hideWarn} className="playbook-section__title-warn">
            <Icon name="warning" size="small" role="img" aria-label="Warning" aria-hidden={undefined} />
          </Tooltip>
        </Heading>
        {overrideNote && (
          <Text as="span" className="playbook-section__override-note">
            {overrideNote}
          </Text>
        )}
        {showCollapse && (
          <Button
            variant="ghost"
            size="sm"
            className="playbook-section__collapse-toggle field-focus-visible"
            data-hidden={warn || undefined}
            onPress={warn ? undefined : handleToggle}
            aria-expanded={!collapsed}
            aria-label={collapsed ? `Expand ${title}` : `Collapse ${title}`}
            tabIndex={warn ? -1 : undefined}
            aria-hidden={warn || undefined}
          >
            <Icon
              name="chevron-down"
              size="small"
              className="playbook-section__collapse-chevron"
              data-open={!collapsed || undefined}
              aria-hidden="true"
            />
          </Button>
        )}
      </div>
      {(!collapsed || forceChildren) && children}
    </section>
  );
};
