import { useMemo } from 'react';
import { Details } from '@/components/ui/composite';
import { SectionWrapper } from '@/components/ui/core/layout';
import { calculateArmorClass, calculateMissileArmorClass, calculateMovementRate, calculateHitDie, dieSize, fixedHPGain } from '@/utils';
import type { Character } from '@/types';

interface CharacterDefenseProps {
  readonly character: Character;
  readonly className?: string;
  readonly size?: 'sm' | 'md' | 'lg';
}

export default function CharacterDefense({ character, className = '', size = 'md' }: CharacterDefenseProps) {
  // Calculate Armor Class
  const armorClass = useMemo(() => {
    return calculateArmorClass(character);
  }, [character]);

  const missileArmorClass = useMemo(() => calculateMissileArmorClass(character), [character]);

  // Calculate Movement Rate
  const movementRate = useMemo(() => {
    return calculateMovementRate(character);
  }, [character]);

  // Calculate Hit Dice
  const hitDice = useMemo(() => {
    // Get the base hit die (handles both standard and custom classes)
    const baseHitDie = calculateHitDie(character);
    if (!baseHitDie) {
      return '1d6'; // Fallback
    }

    const dieType = `d${dieSize(baseHitDie) ?? 6}`;

    // For custom classes or levels 1-9, just multiply by level
    if (character.level <= 9) {
      return `${character.level}${dieType}`;
    }

    // Handle levels above 9 - cap at 9 dice and add flat bonus
    const bonusHitPoints = (character.level - 9) * fixedHPGain(character.class);
    return `9${dieType}+${bonusHitPoints}`;
  }, [character]);

  const detailsItems = [
    {
      label: 'Armor Class',
      children: armorClass.toString(),
    },
    // shown only when a shield makes it differ (Armor and Shields, p. 1-2)
    ...(missileArmorClass === armorClass ? [] : [{ label: 'Missile AC', children: missileArmorClass.toString() }]),
    {
      label: 'Movement',
      children: movementRate,
    },
    {
      label: 'Hit Dice',
      children: hitDice,
    },
  ];

  return (
    <SectionWrapper title="Defense & Movement" size={size} className={className}>
      <div className="sheet-pad" data-size={size}>
        <Details items={detailsItems} layout="vertical" size={size} />
      </div>
    </SectionWrapper>
  );
}
