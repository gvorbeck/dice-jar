import { Heading, Input, Stack } from '@/ui';
import { useDebouncedTextField } from '@dice-jar/browser';
import type { CharacterData } from '@/model';

interface OtherThingsFieldProps {
  value: string;
  onSave: (data: Partial<CharacterData>) => Promise<void>;
}

export const OtherThingsField = ({ value, onSave }: OtherThingsFieldProps) => {
  const field = useDebouncedTextField(value, (v) => onSave({ inventoryOtherThings: v }));
  return (
    <Stack gap={2}>
      <Heading as="h4" size="sm">
        Other things *(animals, kits, stashed items, etc.)*
      </Heading>
      <Input
        multiline
        value={field.value}
        onChange={(e) => field.onChange(e.target.value)}
        onBlur={field.onBlur}
        placeholder="Notes…"
        aria-label="Other things"
        rows={3}
      />
    </Stack>
  );
};
