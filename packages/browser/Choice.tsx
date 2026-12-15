import type { ReactNode } from 'react';
import { Radio, RadioGroup } from 'react-aria-components';

/**
 * One answer of a RadioGroup, drawn like Check: the React Aria radio with the classes `choice choice--radio`, then `.choice__mark`
 * (the mark the app draws) and the children. The radio has `data-selected`, `data-hovered`, `data-focus-visible` and `data-disabled`.
 */
export const Choice = ({ value, disabled = false, children }: { value: string; disabled?: boolean; children: ReactNode }) => (
  <Radio className="choice choice--radio" value={value} isDisabled={disabled}>
    <span className="choice__mark" />
    {children}
  </Radio>
);

export { RadioGroup };
