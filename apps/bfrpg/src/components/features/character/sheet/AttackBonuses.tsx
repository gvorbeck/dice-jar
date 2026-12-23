import { useMemo } from 'react';
import { InfoTooltip } from '@/components/ui/core/feedback';
import { SectionWrapper } from '@/components/ui/core/layout';
import RollableButton from '@/components/domain/dice/RollableButton';
import { formatModifier } from '@/utils';
import { getAttackBonuses } from '@/utils/combatCalculations';
import { useDiceRoll } from '@/hooks/dice/useDiceRoll';
import type { Character } from '@/types';

interface AttackBonusesProps {
  character: Character;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export default function AttackBonuses({ character, className = '', size = 'md' }: AttackBonusesProps) {
  const { rollAttack } = useDiceRoll();

  const attackBonuses = useMemo(() => getAttackBonuses(character), [character]);

  const getTooltipContent = () => {
    let content = 'Base: from level and class • Melee: base + STR modifier';
    if (attackBonuses.racial.melee !== 0) {
      content += ` + racial (${formatModifier(attackBonuses.racial.melee)})`;
    }
    content += ' • Missile: base + DEX modifier';
    if (attackBonuses.racial.missile !== 0) {
      content += ` + racial (${formatModifier(attackBonuses.racial.missile)})`;
    }
    return content;
  };

  return (
    <SectionWrapper title="Attack Bonuses" tools={<InfoTooltip content={getTooltipContent()} />} size={size} className={className}>
      <div className="sheet-pad" data-size={size}>
        <div className="roll-list">
          {[
            { label: 'Base', value: attackBonuses.base, type: 'Base' },
            { label: 'Melee', value: attackBonuses.melee, type: 'Melee' },
            { label: 'Missile', value: attackBonuses.missile, type: 'Missile' },
            ...(attackBonuses.bow === undefined ? [] : [{ label: 'Bow', value: attackBonuses.bow, type: 'Bow' }]),
          ].map((item, index) => (
            <RollableButton
              key={index}
              label={item.label}
              value={formatModifier(item.value)}
              onPress={() => rollAttack(item.type, item.value)}
              tooltip={`Click to roll ${item.label.toLowerCase()} attack`}
              size={size}
            />
          ))}
        </div>
      </div>
    </SectionWrapper>
  );
}
