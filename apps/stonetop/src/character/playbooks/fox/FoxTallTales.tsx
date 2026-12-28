import { useCallback } from 'react';
import { Checkbox, CheckboxGroup, Divider, Text } from '@/ui';
import { PlaybookSection } from '@/playbook/PlaybookSection';
import { usePlaybookChecked } from '@/lib/usePlaybookChecked';
import { LEFTOVER_ITEMS, LOCATION_ITEMS, OUTCOME_ITEMS, TALE_ITEMS } from '@/rules/extras';
import type { PlaybookSectionProps } from '@/model';

type FoxTallTalesProps = PlaybookSectionProps;

export const FoxTallTales = ({ data, onSave }: FoxTallTalesProps) => {
  const { checked, handleChange } = usePlaybookChecked(data, onSave, 'foxTallTales');

  const lostChecked = checked['tales-lost'] ?? false;
  const taleItemsWithoutLost = TALE_ITEMS.filter((item) => item.id !== 'tales-lost');

  const handleLostChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => handleChange('tales-lost', e.target.checked),
    [handleChange],
  );

  return (
    <PlaybookSection title="Tall Tales">
      <Text font="serif" color="muted" leading="normal">
        Someone like you gets into all sorts of trouble, whether you mean to or not. Mix and match the following to come up with a couple of
        your more memorable adventures, and write them down in the space at the bottom of this column.
      </Text>
      <div className="col gap-2">
        <Text font="serif" color="muted" leading="normal">
          There was that time that you… (choose 1 per tale)
        </Text>
        <div className="col gap-2">
          <div className="col gap-2">
            <Checkbox checked={lostChecked} onChange={handleLostChange} label="… got lost in (choose 1):" />
            <div className="fox-tall-tales-location-sub">
              <CheckboxGroup items={LOCATION_ITEMS} checked={checked} onChange={handleChange} max={1} disabled={!lostChecked} />
            </div>
          </div>
          <CheckboxGroup items={taleItemsWithoutLost} checked={checked} onChange={handleChange} />
        </div>
      </div>
      <Divider />
      <CheckboxGroup label="And you ended up… (choose 1 or 2 per tale)" items={OUTCOME_ITEMS} checked={checked} onChange={handleChange} />
      <Divider />
      <CheckboxGroup label="But all you've got left to show for it is…" items={LEFTOVER_ITEMS} checked={checked} onChange={handleChange} />
    </PlaybookSection>
  );
};
