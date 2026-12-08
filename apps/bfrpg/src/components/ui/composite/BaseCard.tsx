import { Button } from '@dice-jar/browser';
import { Link } from 'react-router-dom';

import { Icon } from '@/components/ui/core/display';
import { Card } from '@/components/ui/core/display';
import type { ReactNode } from 'react';
import './BaseCard.css';

interface BaseCardProps {
  id: string;
  name: string;
  user: { uid: string } | null;
  href: string;
  onDelete: (id: string, name: string) => void;
  onCopy: (url: string, name: string) => void;
  isDeleting: boolean;
  children: ReactNode;
}

export function BaseCard({ id, name, user, href, onDelete, onCopy, isDeleting, children }: BaseCardProps) {
  return (
    <Card variant="gradient" size="default" className="base-card">
      {/* Clickable overlay for entire card */}
      <Link to={href} className="base-card__link" aria-label={`View ${name}`} />

      {/* Background decoration */}
      <div className="base-card__glow" data-corner="top-right" />
      <div className="base-card__glow" data-corner="bottom-left" />

      <div className="base-card__body">
        {children}

        {/* Action Area */}
        {user && (
          <div className="base-card__actions">
            <Button
              variant="secondary"
              size="sm"
              className="card-action"
              onPress={() => {
                const fullUrl = `${window.location.origin}${href}`;
                onCopy(fullUrl, name);
              }}
              icon={<Icon name="copy" size="xs" />}
              aria-label={`Copy character sheet URL for ${name}`}
              title={`Copy character sheet URL for ${name}`}
            />
            <Button
              variant="secondary"
              size="sm"
              className="card-action card-action--danger"
              onPress={() => {
                onDelete(id, name);
              }}
              disabled={isDeleting}
              aria-label={`Delete ${name}`}
              title={`Delete ${name}`}
            >
              {isDeleting ? <div className="base-card__spinner" /> : <Icon name="trash" size="xs" />}
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
