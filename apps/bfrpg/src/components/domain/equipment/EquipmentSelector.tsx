import { useCallback, useMemo, memo } from 'react';
import { useLoad, Button } from '@dice-jar/browser';
import Accordion from '@/components/ui/core/layout/Accordion';
import Card from '@/components/ui/core/display/Card';
import InfoCardHeader from '@/components/ui/composite/InfoCardHeader';
import Typography from '@/components/ui/core/display/Typography';

import { Icon, type IconName } from '@/components/ui/core/display/Icon';
import { LoadingState } from '@/components/ui/core/feedback/LoadingState';
import type { Character, Equipment } from '@/types';
import { loadAllEquipment } from '@/services/dataLoader';
import { CACHE_KEYS } from '@/constants';
import { findById } from '@/utils';
import { calculateTotalGoldValue, convertToGoldFromAbbreviation, payGold } from '@/utils/currency';
import { allRaces, allClasses } from '@/data';
import { isEquipmentRestricted } from '@/utils/equipment';
import './EquipmentSelector.css';

type EquipmentWithIndex = Equipment & {
  [key: string]: unknown;
};

// Buy: the item costs coins, and a class or race that cannot use it is turned away. Loot: the item is free and always added.
type ShopMode = 'buy' | 'loot';

interface EquipmentSelectorProps {
  character: Character;
  mode: ShopMode;
  onEquipmentAdd: (equipment: Equipment) => void;
  /** One level under the section that holds the shop. */
  headingLevel: 'h3' | 'h5';
}

/**
 * Helper component for displaying an icon with text in a consistent format
 */
function IconText({ icon, children }: { icon: IconName; children: React.ReactNode }) {
  return (
    <span className="shop__icon-text">
      <Icon name={icon} size="xs" aria-hidden={true} />
      {children}
    </span>
  );
}

/**
 * Creates button text with appropriate restriction messages
 */
function createButtonText(canAfford: boolean, restrictionReason?: string): string {
  let text = 'Add';

  if (!canAfford) {
    text += " (Can't Afford)";
  }

  if (restrictionReason) {
    text += ` (${restrictionReason})`;
  }

  return text;
}

const loadEquipment = async () => (await loadAllEquipment()) as EquipmentWithIndex[];

function EquipmentSelector({ character, mode, onEquipmentAdd, headingLevel }: EquipmentSelectorProps) {
  const { data, error } = useLoad(CACHE_KEYS.EQUIPMENT_ALL, loadEquipment);
  const isLoading = !data && !error;
  const allEquipment = data ?? [];

  // Memoize character restriction data to avoid recalculating on every render
  const characterRestrictionData = useMemo(() => {
    const characterRace = findById(character.race, allRaces);
    const characterClass = findById(character.class, allClasses);

    return {
      race: characterRace,
      classes: characterClass ? [characterClass] : [],
      currency: calculateTotalGoldValue(character.currency),
    };
  }, [character.race, character.class, character.currency]);

  const renderEquipmentItem = useCallback(
    (equipment: EquipmentWithIndex) => {
      const costDisplay = `${equipment.costValue} ${equipment.costCurrency}`;
      const weightDisplay = typeof equipment.weight === 'number' && equipment.weight > 0 ? `${equipment.weight} lbs` : '—';

      // Calculate cost in gold pieces for affordability check
      const costInGold = convertToGoldFromAbbreviation(equipment.costValue, equipment.costCurrency as 'gp' | 'sp' | 'cp' | 'ep' | 'pp');

      // Looting is free, and a character can carry what it cannot use.
      const looting = mode === 'loot';
      const canAfford = looting || payGold(character.currency, costInGold) !== null;
      const restriction = isEquipmentRestricted(equipment, characterRestrictionData);
      const canUse = looting || !restriction.restricted;
      const canAdd = canAfford && canUse;

      return (
        <Card variant="standard" hover>
          <div className="shop__item">
            <div>
              <div className="shop__item-name">{equipment.name}</div>
              <div className="shop__item-facts">
                <IconText icon="coin">{costDisplay}</IconText>
                <IconText icon="weight">{weightDisplay}</IconText>
                {equipment.damage && <IconText icon="damage">{equipment.damage}</IconText>}
                {equipment.AC && <IconText icon="shield">AC {equipment.AC}</IconText>}
              </div>
            </div>
            <Button onPress={() => onEquipmentAdd(equipment)} disabled={!canAdd} variant={canAdd ? 'primary' : 'secondary'} size="sm">
              {createButtonText(canAfford, !canUse ? restriction.reason : undefined)}
            </Button>
          </div>
        </Card>
      );
    },
    [character.currency, characterRestrictionData, mode, onEquipmentAdd],
  );

  return (
    <section className="step-block shop">
      <Typography variant="sectionHeading" as={headingLevel}>
        Available Equipment
      </Typography>

      <Card variant="info" className="step-card">
        <InfoCardHeader icon="info" title={mode === 'buy' ? 'Shopping Guide' : 'Looting Guide'} />
        <Typography variant="description" color="primary">
          Browse and select equipment for your character. Items are organized by category.
          <span className="shop__aside">
            {mode === 'buy'
              ? ' Buying takes the cost from your coins. You can only buy items you can afford.'
              : ' Looting adds items for free. Your gold does not change.'}
          </span>
        </Typography>
      </Card>

      {isLoading ? (
        <LoadingState message="Loading equipment..." />
      ) : (
        <Card variant="standard" className="shop__card">
          <Accordion items={allEquipment} sortBy="category" searchPlaceholder="Search equipment..." renderItem={renderEquipmentItem} />
        </Card>
      )}
    </section>
  );
}

export default memo(EquipmentSelector);
