import { useCallback, useState } from 'react';
import { useCharacterField } from '@/lib/useCharacterField';
import { Collapse, Stack, Text, Icon } from '@/ui';
import { useUndoToast, Button, Field } from '@dice-jar/browser';
import { generateId } from '@/lib/id';
import { Move } from '../Move';
import type { CharacterData } from '@/model';

interface CustomMovesProps {
  data: CharacterData | undefined;
  onSave: (data: Partial<CharacterData>) => Promise<void>;
}

export const CustomMoves = ({ data, onSave }: CustomMovesProps) => {
  const { value: moves, save } = useCharacterField('customMoves', data?.customMoves ?? [], onSave, 'Failed to save custom move.');
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const undoToast = useUndoToast();

  const trimmedName = name.trim();
  const trimmedText = text.trim();
  const canAdd = trimmedName !== '' && trimmedText !== '';

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!canAdd) return;
      save((current) => [...current, { id: generateId(), name: trimmedName, text: trimmedText }]);
      setName('');
      setText('');
    },
    [canAdd, save, trimmedName, trimmedText],
  );

  const remove = (move: (typeof moves)[number]) => {
    const at = moves.indexOf(move);
    save((current) => current.filter((m) => m.id !== move.id));
    undoToast(`Removed ${move.name}`, () => save((current) => [...current.slice(0, at), move, ...current.slice(at)]));
  };

  return (
    <Collapse label="Custom Moves">
      <Text color="muted" className="moves-helper-text">
        These moves apply only to specific game or setting elements, and only if you choose to use them. Consult your GM.
      </Text>
      {moves.length > 0 ? (
        <div className="moves-move-grid">
          {moves.map((m) => (
            <Move
              key={m.id}
              title={m.name}
              // Each non-empty line of the textarea becomes its own paragraph; a para block renders as one run.
              move={{
                id: m.id,
                name: m.name,
                body: m.text
                  .split('\n')
                  .filter((line) => line.trim() !== '')
                  .map((line) => ({ kind: 'para' as const, text: line })),
              }}
              headerAction={
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Icon name="trash" size="small" />}
                  aria-label={`Remove ${m.name}`}
                  onPress={() => remove(m)}
                />
              }
            />
          ))}
        </div>
      ) : (
        <Text color="muted">No custom moves yet.</Text>
      )}
      <form onSubmit={handleSubmit} className="mt-4">
        <Stack gap={3}>
          <Field label="Move name" value={name} onChange={setName} />
          <Field label="Move text" hint="Bold and italic only" area rows={4} value={text} onChange={setText} />
          <Button variant="primary" size="md" type="submit" disabled={!canAdd}>
            Add move
          </Button>
        </Stack>
      </form>
    </Collapse>
  );
};
