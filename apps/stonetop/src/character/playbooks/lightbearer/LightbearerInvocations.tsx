import { useCallback, memo } from 'react';
import { Text } from '@/ui';
import { PlaybookSection } from '@/playbook/PlaybookSection';
import { Move } from '../../Move';
import { usePlaybookChecked } from '@/lib/usePlaybookChecked';
import { INVOCATION_INTRO, LIGHTBEARER_INVOCATIONS } from '@/rules/moves/lightbearerInvocations';
import type { MoveDefinition, PlaybookSectionProps } from '@/model';

interface InvocationMoveProps {
  inv: MoveDefinition;
  isChecked: boolean;
  onChange: (id: string, val: boolean) => void;
}

// Invocations have a single select box (leftControl 1, no take boxes), so onTakesChange is never invoked.
const noop = () => {};

const InvocationMove = memo(({ inv, isChecked, onChange }: InvocationMoveProps) => {
  const handleChange = useCallback((val: boolean) => onChange(inv.id, val), [inv.id, onChange]);
  return (
    <Move
      title={inv.name}
      move={inv}
      selection={{ selected: isChecked, onSelectChange: handleChange, takesChecked: 0, onTakesChange: noop }}
    />
  );
});

type LightbearerInvocationsProps = PlaybookSectionProps;

export const LightbearerInvocations = ({ data, onSave }: LightbearerInvocationsProps) => {
  const { checked, handleChange } = usePlaybookChecked(data, onSave, 'lightbearerInvocations');

  const sorted = [
    ...LIGHTBEARER_INVOCATIONS.filter((inv) => checked[inv.id]),
    ...LIGHTBEARER_INVOCATIONS.filter((inv) => !checked[inv.id]),
  ];

  return (
    <PlaybookSection title="Invocations">
      <div className="lightbearer-invocations-intro">
        {INVOCATION_INTRO.map((line) => (
          <Text key={line} font="serif" color="muted">
            {line}
          </Text>
        ))}
      </div>
      <div className="lightbearer-invocations-grid">
        {sorted.map((inv) => (
          <InvocationMove key={inv.id} inv={inv} isChecked={checked[inv.id] ?? false} onChange={handleChange} />
        ))}
      </div>
    </PlaybookSection>
  );
};
