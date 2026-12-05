import { Input, Stack } from '@/ui';
import { Move } from '@/character/Move/Move';
import { HOMEFRONT_MOVES } from '@/rules/moves';
import { useDebouncedTextField } from '@dice-jar/browser';
import type { SteadingData } from '@/model';

type SeasonKey = 'springNotes' | 'summerNotes' | 'autumnNotes' | 'winterNotes';

const SEASONS: { key: SeasonKey; label: string }[] = [
  { key: 'springNotes', label: 'Spring notes' },
  { key: 'summerNotes', label: 'Summer notes' },
  { key: 'autumnNotes', label: 'Autumn notes' },
  { key: 'winterNotes', label: 'Winter notes' },
];

const SEASONS_CHANGE = HOMEFRONT_MOVES.find((m) => m.id === 'seasons-change')!;

interface SeasonNotesFieldProps {
  field: SeasonKey;
  label: string;
  value: string;
  onSave: (patch: Partial<SteadingData>) => Promise<void>;
}

const SeasonNotesField = ({ field, label, value, onSave }: SeasonNotesFieldProps) => {
  const text = useDebouncedTextField(value, (v) => onSave({ [field]: v }));
  return (
    <Input
      multiline
      value={text.value}
      onChange={(e) => text.onChange(e.target.value)}
      onBlur={text.onBlur}
      label={label}
      placeholder="Improvements and other effects to remember this season…"
      rows={2}
    />
  );
};

interface SeasonsChangeProps {
  steading: Partial<SteadingData>;
  onSave: (patch: Partial<SteadingData>) => Promise<void>;
}

export const SeasonsChange = ({ steading, onSave }: SeasonsChangeProps) => (
  <Stack gap={3}>
    <Move title={SEASONS_CHANGE.name} move={SEASONS_CHANGE} />
    {SEASONS.map(({ key, label }) => (
      <SeasonNotesField key={key} field={key} label={label} value={steading[key] ?? ''} onSave={onSave} />
    ))}
  </Stack>
);
