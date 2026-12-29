import { Icon } from '@/ui/Icon/Icon';
import type { PlaybookType } from '@/model';

/** The mark of a playbook and its name. */
export const Emblem = ({ playbook, label }: { playbook: PlaybookType; label: string }) => (
  <p className="emblem">
    <Icon playbookIcon={playbook} />
    <span>{label}</span>
  </p>
);
