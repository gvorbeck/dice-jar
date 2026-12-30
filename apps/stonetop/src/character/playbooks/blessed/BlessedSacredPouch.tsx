import { useCallback } from 'react';
import { useOptimisticField } from '@/lib/useOptimisticField';
import { CheckboxGroup, Divider, Radio, RadioGroup, Text } from '@/ui';
import { bigMagicCount } from '@/lib/bigMagic';
import { PlaybookSection } from '@/playbook/PlaybookSection';
import { resolvePlaybookFeatures, featurePatch } from '@/lib/resolvePlaybookFeatures';
import { IS_LINES, POUCH_TRAITS } from '@/rules/blessed';
import type { PlaybookSectionProps } from '@/model';

type BlessedSacredPouchProps = PlaybookSectionProps;

export const BlessedSacredPouch = ({ data, onSave }: BlessedSacredPouchProps) => {
  const features = resolvePlaybookFeatures(data);

  const {
    value: is,
    ref: isRef,
    save: saveIs,
  } = useOptimisticField(features.sacredPouchIs ?? {}, (next) => onSave(featurePatch(data, { sacredPouchIs: next })), 'Failed to save.');
  // Falls back to the legacy single-string field for characters saved before Big Magic support.
  const {
    value: traits,
    ref: traitsRef,
    save: saveTraits,
  } = useOptimisticField(
    features.sacredPouchTraits ?? (features.sacredPouchTrait ? { [features.sacredPouchTrait]: true } : {}),
    (next) => onSave(featurePatch(data, { sacredPouchTraits: next })),
    'Failed to save.',
  );
  const traitPicks = 1 + bigMagicCount(data);

  const handleIs = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const key = e.currentTarget.dataset['key']!;
      saveIs({ ...isRef.current, [key]: e.currentTarget.value });
    },
    [saveIs, isRef],
  );

  const handleTrait = useCallback(
    (id: string, checked: boolean) => {
      saveTraits({ ...traitsRef.current, [id]: checked });
    },
    [saveTraits, traitsRef],
  );

  return (
    <PlaybookSection title="Sacred Pouch">
      <div className="col gap-3">
        <Text size="xs" color="muted" leading="normal">
          Your sacred pouch (*magical*) doesn't take up space in your inventory. It can hold up to 3 Stock (sacred herbs, powders, stones,
          pigments, chalks, clay, and so forth). Each time you gain an even-numbered level, your pouch can hold +1 Stock. When ***anyone but
          you looks inside your sacred pouch and touches the materials therein***, the Stock is ruined.
        </Text>
        <Text size="xs" color="muted" leading="normal">
          When you **have a few days of downtime in familiar terrain**, you may replenish your Stock.
        </Text>
        <Text size="xs" color="muted" leading="normal">
          When you **Forage**, you can produce Stock instead of provisions.
        </Text>

        <Divider />

        <Text size="xs" color="muted" className="blessed-sacred-pouch-instruction">
          Your sacred pouch is… (choose 1 on each line)
        </Text>
        <div className="col">
          {IS_LINES.map((line) => (
            <div key={line.key} className="blessed-sacred-pouch-is-row">
              <RadioGroup legend={line.label} legendHidden className="blessed-sacred-pouch-option-row">
                {line.options.map((opt) => (
                  <Radio
                    key={opt}
                    name={`sacred-pouch-is-${line.key}`}
                    value={opt}
                    data-key={line.key}
                    checked={is[line.key] === opt}
                    onChange={handleIs}
                    label={opt}
                  />
                ))}
              </RadioGroup>
            </div>
          ))}
        </div>

        <Divider />

        <Text size="xs" color="muted" className="blessed-sacred-pouch-instruction">
          What remarkable trait does it possess? (choose {traitPicks})
        </Text>
        <CheckboxGroup items={POUCH_TRAITS} checked={traits} onChange={handleTrait} max={traitPicks} />
      </div>
    </PlaybookSection>
  );
};
