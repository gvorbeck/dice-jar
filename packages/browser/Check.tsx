import type { ReactNode } from 'react';
import { Checkbox } from 'react-aria-components';

/**
 * A checkbox that reads as a line of the sheet: the React Aria checkbox with the class `choice`, then `.choice__mark` (the box the app
 * draws) and the children. The checkbox has `data-selected`, `data-hovered`, `data-focus-visible` and `data-disabled`.
 */
export const Check = ({
  selected,
  onChange,
  disabled = false,
  id,
  children,
}: {
  selected: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  id?: string;
  children: ReactNode;
}) => (
  <Checkbox className="choice" {...(id !== undefined && { id })} isSelected={selected} onChange={onChange} isDisabled={disabled}>
    <span className="choice__mark" />
    {children}
  </Checkbox>
);
