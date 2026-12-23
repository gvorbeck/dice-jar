import { Button } from '@dice-jar/browser';
import Card from '@/components/ui/core/display/Card';
import Typography from '@/components/ui/core/display/Typography';

import SectionHeader from '@/components/ui/composite/SectionHeader';
import { Icon } from '@/components/ui/core/display/Icon';
import { useDiceRoll } from '@/hooks/dice/useDiceRoll';
import { cn } from '@dice-jar/cn';
import './TurnUndeadSection.css';

interface TurnUndeadSectionProps {
  className?: string;
}

export default function TurnUndeadSection({ className }: TurnUndeadSectionProps) {
  const { rollAbility } = useDiceRoll();

  const handleTurnUndeadRoll = () => {
    rollAbility('Turn Undead', 0);
  };

  const cx = cn('turn-undead', className);
  return (
    <section aria-labelledby="turn-undead-heading" className={cx}>
      <SectionHeader
        level={3}
        title={
          <span className="icon__heading" id="turn-undead-heading">
            Turn Undead
          </span>
        }
        dotColor="purple"
        extra={
          <Button size="sm" variant="secondary" onPress={handleTurnUndeadRoll} icon={<Icon name="dice" size="sm" />}>
            Roll d20
          </Button>
        }
      />

      <Typography variant="caption" className="turn-undead__note">
        Faith-based ability • Can retry if successful, but cannot retry for one full turn if failed
      </Typography>

      <Card variant="standard" size="compact">
        <Typography variant="body">
          Clerics can Turn the undead, that is, drive away undead monsters by means of faith alone. The Cleric brandishes their holy symbol
          and calls upon the power of their divine patron. The player rolls 1d20 and tells the GM the result.
        </Typography>
      </Card>
    </section>
  );
}
