import Switch from '@/components/ui/core/primitives/Switch';
import Typography from '@/components/ui/core/display/Typography';
import { cn } from '@dice-jar/browser';
import './OptionToggle.css';

interface OptionToggleProps {
  title: string;
  description: string;
  switchLabel: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  className?: string;
}

export function OptionToggle({ title, description, switchLabel, checked, onCheckedChange, className }: OptionToggleProps) {
  const cx = cn('option-toggle', className);
  return (
    <div className={cx}>
      <div>
        <Typography variant="baseSectionHeading" color="zinc">
          {title}
        </Typography>
        <Typography variant="helper" color="muted">
          {description}
        </Typography>
      </div>
      <Switch label={switchLabel} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}
