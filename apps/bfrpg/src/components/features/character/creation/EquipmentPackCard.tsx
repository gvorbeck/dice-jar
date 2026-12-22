import { Button } from '@dice-jar/browser';
import { memo } from 'react';
import { Card, Typography, Badge } from '@/components/ui/core/display';
import { Icon } from '@/components/ui';
import Details from '@/components/ui/composite/Details';
import type { EquipmentPack } from '@/types';
import { findEquipmentById } from '@/utils/equipment';
import './EquipmentPackCard.css';

interface EquipmentPackCardProps {
  pack: EquipmentPack;
  isSelected: boolean;
  isRecommended: boolean;
  isAffordable: boolean;
  characterClasses: string;
  onSelect: (pack: EquipmentPack) => void;
  onConfirm?: (pack: EquipmentPack) => void;
  isLoading?: boolean;
}

function EquipmentPackCard({
  pack,
  isSelected,
  isRecommended,
  isAffordable,
  characterClasses,
  onSelect,
  onConfirm,
  isLoading = false,
}: EquipmentPackCardProps) {
  const handleCardClick = (e: React.MouseEvent) => {
    // Don't select the pack if clicking on the confirm button or if not affordable
    if ((e.target as HTMLElement).closest('button')) return;
    if (!isAffordable) return;
    onSelect(pack);
  };

  return (
    <Card
      variant={isSelected ? 'success' : 'standard'}
      className="pack"
      data-selected={isSelected || undefined}
      data-affordable={isAffordable || undefined}
      onClick={handleCardClick}
    >
      <div className="pack__head">
        <div>
          <Typography variant="h6" as="h5">
            {pack.name}
          </Typography>
          <div className="pack__badges">
            {isRecommended && (
              <Badge variant="success" size="sm">
                Recommended for {characterClasses}
              </Badge>
            )}
            {!isAffordable && (
              <Badge variant="danger" size="sm">
                Not enough gold
              </Badge>
            )}
          </div>
          <Typography variant="bodySmall" color="secondary">
            {pack.description}
          </Typography>
        </div>
      </div>

      <div className="pack__costs">
        <div>
          <div className="pack__coin">
            <Icon name="coin" size="sm" />
            <span className="pack__cost">{pack.cost} gp</span>
          </div>
          <div>
            <Icon name="weight" size="sm" />
            <span className="pack__weight">{pack.weight} lb</span>
          </div>
        </div>
      </div>

      <Details
        items={[
          {
            label: `View contents (${pack.items.length} items)`,
            children: (
              <div className="pack__items">
                {pack.items.map((item, index) => {
                  const equipment = findEquipmentById(item.equipmentId);
                  const equipmentName = equipment?.name || `Unknown (${item.equipmentId})`;

                  return (
                    <div key={index}>
                      <span>
                        {item.quantity}× {equipmentName}
                      </span>
                    </div>
                  );
                })}
              </div>
            ),
          },
        ]}
        layout="cards"
        size="sm"
      />

      {!isSelected && isAffordable && (
        <div className="pack__confirm">
          <Button variant="secondary" size="sm" onPress={() => onSelect(pack)} aria-label={`Choose ${pack.name}`}>
            Choose
          </Button>
        </div>
      )}

      {isSelected && onConfirm && (
        <div className="pack__confirm">
          <Button
            variant="primary"
            size="md"
            onPress={() => onConfirm(pack)}
            loading={isLoading}
            disabled={isLoading || !isAffordable}
            icon={<Icon name="check" size="sm" />}
          >
            {isAffordable ? `Equip This Pack (${pack.cost} gp)` : `Cannot Afford (${pack.cost} gp)`}
          </Button>
        </div>
      )}
    </Card>
  );
}

export default memo(EquipmentPackCard);
