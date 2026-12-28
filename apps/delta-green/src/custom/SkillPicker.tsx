import { useContext } from 'react';
import { ComboBox, ComboBoxStateContext, Input, Label, ListBox, ListBoxItem, Popover } from 'react-aria-components';
import { Select } from '@dice-jar/browser';
import { SKILL_FAMILIES, TYPED_SKILLS, TYPE_SUGGESTIONS, familyOf, makeKey, typeOf } from '@/rules/data/skills';

/** Opens the list on click. Keyboard focus alone (tabbing past) stays quiet. */
const ClickInput = () => {
  const state = useContext(ComboBoxStateContext);
  return <Input placeholder="type…" maxLength={100} onClick={() => state?.open(null, 'manual')} />;
};

type TypeInputProps = { label: string; suggestions: readonly string[]; value: string; onChange: (value: string) => void };
/** Free text with suggestions. A ComboBox and not a <datalist>, so that the theme can style the list. */
export function TypeInput({ label, suggestions, value, onChange }: TypeInputProps) {
  const items = suggestions.map((id) => ({ id }));
  // A value that already is a suggestion would filter the list down to itself, so the list shows everything.
  const complete = items.some((i) => i.id.toLowerCase() === value.toLowerCase());
  return (
    <ComboBox
      className="field combo"
      allowsCustomValue
      inputValue={value}
      onInputChange={onChange}
      defaultItems={items}
      {...(complete && { defaultFilter: () => true })}
    >
      <Label className="field__label">{label}</Label>
      <ClickInput />
      <Popover className="popover">
        <ListBox className="listbox">{(t: { id: string }) => <ListBoxItem className="option">{t.id}</ListBoxItem>}</ListBox>
      </Popover>
    </ComboBox>
  );
}

const FAMILIES = [
  { value: '', label: '— select —' },
  ...SKILL_FAMILIES.filter((f) => f !== 'Unnatural').map((f) => ({ value: f, label: f })),
];
/** One skill as "Family(Type)". '' is not chosen. */
export function SkillPicker({ label, value, onChange }: { label: string; value: string; onChange: (key: string) => void }) {
  const family = familyOf(value);
  return (
    <div className="skill-picker">
      <Select visible label={label} value={family} onChange={onChange} options={FAMILIES} />
      {TYPED_SKILLS.includes(family) && (
        <TypeInput
          label={`${label} type`}
          suggestions={TYPE_SUGGESTIONS[family] ?? []}
          value={typeOf(value)}
          onChange={(type) => onChange(makeKey(family, type))}
        />
      )}
    </div>
  );
}
