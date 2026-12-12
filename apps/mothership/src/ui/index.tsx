import { Field } from '@dice-jar/browser';
import { MAX_LINE, type Character } from '@/model/character';

// The form-control chunk: pieces that bring in react-aria, which the landing and crew pages load only on demand.

export type Up = (fn: (draft: Character) => void) => void;

/** Name and pronouns, as the creator's last step and the sheet both ask for them. */
export const NameFields = ({ c, up }: { c: Character; up: Up }) => (
  <>
    <Field label="Name" max={MAX_LINE} value={c.name} onChange={(v) => up((d) => void (d.name = v))} />
    <Field label="Pronouns" max={MAX_LINE} value={c.pronouns} onChange={(v) => up((d) => void (d.pronouns = v))} />
  </>
);
