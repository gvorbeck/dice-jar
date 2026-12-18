import { Button } from '@dice-jar/browser';
import { Icon } from '@/components/ui';

import { Typography, Card, Badge, Image } from '@/components/ui/core/display';
import type { CombatantWithInitiative } from '@/types';
import './Combat.css';

interface CombatantCardProps {
  combatant: CombatantWithInitiative;
  index: number;
  variant: 'combat' | 'available';
  onAction?: (action: string, index: number) => void;
  isActive?: boolean;
}

export default function CombatantCard({ combatant, index, variant, onAction, isActive = false }: CombatantCardProps) {
  const missile = combatant.missileAc !== undefined && combatant.missileAc !== combatant.ac ? `missile ${combatant.missileAc}` : '';
  return (
    <Card
      size="compact"
      hover
      className="combatant"
      data-active={isActive || undefined}
      role="listitem"
      aria-label={`${combatant.name}, ${combatant.isPlayer ? 'Player' : 'Monster'}, AC ${combatant.ac}${missile && `, ${missile}`}`}
    >
      <div className="combatant__row">
        <div className="combatant__who">
          {combatant.avatar && typeof combatant.avatar === 'string' && (
            <Image variant="avatar" size="xs" src={combatant.avatar} alt={`${combatant.name} avatar`} />
          )}
          <div>
            <div className="combatant__name">
              <Typography variant="body" color="zinc">
                {combatant.name}
              </Typography>
              {combatant.isPlayer && (
                <Badge variant="secondary" size="sm">
                  PLAYER
                </Badge>
              )}
            </div>
            <Typography variant="bodySmall" color="secondary">
              AC {combatant.ac}
              {missile && ` (${missile})`}
            </Typography>
          </div>
        </div>
        {variant === 'combat' ? (
          <Button
            onPress={() => onAction?.('remove', index)}
            variant="destructive"
            size="sm"
            icon={<Icon name="trash" size="sm" />}
            aria-label={`Remove ${combatant.name} from combat`}
          />
        ) : (
          <Button onPress={() => onAction?.('add', index)} variant="primary" size="sm" aria-label={`Add ${combatant.name} to combat`}>
            Add to Combat
          </Button>
        )}
      </div>
    </Card>
  );
}
