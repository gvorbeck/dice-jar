import { useCallback } from 'react';
import { useOptimisticField } from '@/lib/useOptimisticField';
import { CheckboxGroup, Divider, Radio, RadioGroup, Text } from '@/ui';
import { PlaybookSection } from '@/playbook/PlaybookSection';
import { resolvePlaybookFeatures, featurePatch } from '@/lib/resolvePlaybookFeatures';
import { OFFERING_ITEMS, SHRINE_OPTIONS } from '@/rules/blessed';
import type { PlaybookSectionProps } from '@/model';

type BlessedEarthMotherProps = PlaybookSectionProps;

export const BlessedEarthMother = ({ data, onSave }: BlessedEarthMotherProps) => {
  const features = resolvePlaybookFeatures(data);

  const { value: shrine, save: saveShrine } = useOptimisticField(
    features.earthMotherShrine ?? '',
    (next) => onSave(featurePatch(data, { earthMotherShrine: next })),
    'Failed to save.',
  );
  const {
    value: offerings,
    ref: offeringsRef,
    save: saveOfferings,
  } = useOptimisticField(
    features.earthMotherOfferings ?? {},
    (next) => onSave(featurePatch(data, { earthMotherOfferings: next })),
    'Failed to save.',
  );

  const handleOffering = useCallback(
    (id: string, checked: boolean) => {
      saveOfferings({ ...offeringsRef.current, [id]: checked });
    },
    [saveOfferings, offeringsRef],
  );

  return (
    <PlaybookSection title="The Earth Mother">
      <div className="col gap-3">
        <Text size="xs" color="muted" leading="normal">
          {
            "Danu has long been revered by all peoples, though not always worshipped or served by priests. In Stonetop's Pavilion of the Gods, Danu's shrine is…"
          }
        </Text>
        <Text size="xs" color="muted" className="blessed-earth-mother-instruction">
          (choose 1)
        </Text>
        <RadioGroup legend="The shrine is…" legendHidden className="col gap-2">
          {SHRINE_OPTIONS.map((opt) => (
            <Radio key={opt} name="earth-mother-shrine" value={opt} checked={shrine === opt} onChange={() => saveShrine(opt)} label={opt} />
          ))}
        </RadioGroup>

        <Divider />

        <CheckboxGroup
          label="What do the folk of Stonetop leave as offerings?"
          pickNote="(choose 2–3)"
          items={OFFERING_ITEMS}
          checked={offerings}
          onChange={handleOffering}
          max={3}
          columns={2}
        />
      </div>
    </PlaybookSection>
  );
};
