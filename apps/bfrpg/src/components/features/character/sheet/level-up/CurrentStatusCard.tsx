import Card from '@/components/ui/core/display/Card';
import Typography from '@/components/ui/core/display/Typography';
import { TextHeader } from '@/components/ui/composite/TextHeader';
import { calculateHitDie, getPrimaryClassInfo } from '@/utils';
import type { Character, Class } from '@/types';
import './LevelUp.css';

interface CurrentStatusCardProps {
  character: Character;
  currentLevel: number;
  requiredXP: number | undefined;
  availableClasses: Class[];
}

export default function CurrentStatusCard({ character, currentLevel, requiredXP, availableClasses }: CurrentStatusCardProps) {
  // Get primary class info using utility function
  const primaryClassInfo = getPrimaryClassInfo(character, availableClasses);

  const className = primaryClassInfo?.name || 'Unknown';
  const hitDie = calculateHitDie(character) ?? 'N/A';
  const isCustomClass = primaryClassInfo?.isCustom || false;
  return (
    <Card variant="standard" size="default">
      <TextHeader variant="h4" as="h3" size="md">
        Current Status
      </TextHeader>
      <div className="levelup-status">
        <div>
          <Typography variant="bodySmall" color="secondary">
            Current Level:
          </Typography>
          <Typography variant="bodySmall" weight="semibold">
            {currentLevel}
          </Typography>
        </div>
        <div>
          <Typography variant="bodySmall" color="secondary">
            Current XP:
          </Typography>
          <Typography variant="bodySmall" weight="semibold">
            {character.xp.toLocaleString()}
          </Typography>
        </div>
        <div>
          <Typography variant="bodySmall" color="secondary">
            Class:
          </Typography>
          <Typography variant="bodySmall" weight="semibold">
            {className}
          </Typography>
        </div>
        <div>
          <Typography variant="bodySmall" color="secondary">
            Next Level XP:
          </Typography>
          <Typography variant="bodySmall" weight="semibold">
            {isCustomClass ? 'N/A (Custom)' : requiredXP ? requiredXP.toLocaleString() : 'Max Level'}
          </Typography>
        </div>
        <div>
          <Typography variant="bodySmall" color="secondary">
            Current HP:
          </Typography>
          <Typography variant="bodySmall" weight="semibold">
            {character.hp.current}/{character.hp.max}
          </Typography>
        </div>
        <div>
          <Typography variant="bodySmall" color="secondary">
            Hit Die:
          </Typography>
          <Typography variant="bodySmall" weight="semibold">
            {hitDie}
          </Typography>
        </div>
      </div>
    </Card>
  );
}
