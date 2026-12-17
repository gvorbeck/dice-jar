import type { ReactNode } from 'react';
import { Button, Field } from '@dice-jar/browser';
import { MAX_LINE, type Character } from '@/model/character';

// The form-control chunk: pieces that bring in react-aria, which the landing and crew pages load only on demand.

/** Changes a draft copy of the sheet or manifest the page keeps. */
export type Up<T = Character> = (fn: (draft: T) => void) => void;

/** Name and pronouns, as the creator's last step and the sheet both ask for them. */
export const NameFields = ({ c, up }: { c: Character; up: Up }) => (
  <>
    <Field label="Name" max={MAX_LINE} value={c.name} onChange={(v) => up((d) => void (d.name = v))} />
    <Field label="Pronouns" max={MAX_LINE} value={c.pronouns} onChange={(v) => up((d) => void (d.pronouns = v))} />
  </>
);

/** The design's roll button: a live border and a hatch stripe on each side of the label. */
export const RollButton = ({
  children,
  variant = 'roll',
  disabled,
  onPress,
}: {
  children: ReactNode;
  variant?: 'roll' | 'panic';
  disabled?: boolean;
  onPress: () => void;
}) => (
  <Button variant={variant} disabled={disabled} onPress={onPress}>
    <span aria-hidden="true" className="hatch btn__hatch" />
    {children}
    <span aria-hidden="true" className="hatch btn__hatch" />
  </Button>
);
