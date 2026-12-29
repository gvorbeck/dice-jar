import { Button, Tooltip } from '@dice-jar/browser';
import { Icon } from '@/ui';

/** A small button with a die: the app picks. */
export const DiceButton = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Tooltip content={label} side="right">
    <Button className="btn--sm" icon={<Icon name="dice" size="small" />} aria-label={label} onPress={onPress} />
  </Tooltip>
);
