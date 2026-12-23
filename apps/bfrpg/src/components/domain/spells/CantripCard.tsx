import { Button } from '@dice-jar/browser';
import Card from '@/components/ui/core/display/Card';
import Typography from '@/components/ui/core/display/Typography';
import Badge from '@/components/ui/core/display/Badge';

import { Icon } from '@/components/ui/core/display/Icon';
import type { Cantrip } from '@/types';
import type { SpellTypeInfo } from '@/types';
import './CantripCard.css';

interface CantripCardProps {
  cantrip: Cantrip;
  /** One level under the section that lists the card. */
  headingLevel: 'h4' | 'h6';
  spellTypeInfo: SpellTypeInfo;
  onRemove?: (cantripName: string) => void;
  showRemove?: boolean;
  className?: string;
}

export default function CantripCard({ cantrip, headingLevel, spellTypeInfo, onRemove, showRemove = true, className }: CantripCardProps) {
  return (
    <Card
      className={className}
      variant="standard"
      role="article"
      aria-labelledby={`cantrip-${cantrip.name.replace(/\s+/g, '-').toLowerCase()}-title`}
    >
      <div className="cantrip-card-row">
        <div className="cantrip-card-main">
          <div className="cantrip-card-title">
            <Icon name="lightning" size="md" aria-hidden={true} />
            <Typography variant="subHeading" as={headingLevel} id={`cantrip-${cantrip.name.replace(/\s+/g, '-').toLowerCase()}-title`}>
              {cantrip.name}
            </Typography>
            <Badge variant="status" aria-label={`This is a ${spellTypeInfo.singular}`}>
              {spellTypeInfo.capitalizedSingular}
            </Badge>
          </div>
          <Typography variant="caption" aria-describedby={`cantrip-${cantrip.name.replace(/\s+/g, '-').toLowerCase()}-title`}>
            {cantrip.description}
          </Typography>
        </div>
        {showRemove && onRemove && (
          <Button
            size="sm"
            variant="ghost"
            onPress={() => onRemove(cantrip.name)}
            className="cantrip-remove"
            aria-label={`Remove ${cantrip.name} ${spellTypeInfo.singular}`}
            icon={<Icon name="trash" size="sm" />}
          />
        )}
      </div>
    </Card>
  );
}
