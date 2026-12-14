import { useCallback } from 'react';
import { Button, Field, Tooltip, useDebouncedTextField } from '@dice-jar/browser';
import { Checkbox, Icon } from '@/ui';
import type { Portent } from '@/model';

interface PortentRowProps {
  portent: Portent;
  position: number;
  onChange: (id: string, patch: Partial<Pick<Portent, 'text' | 'done'>>) => Promise<void>;
  onRemove: (id: string) => void;
}

// A grim portent (Book 1, p. 290): a box to tick when it happens, and its text.
export const PortentRow = ({ portent, position, onChange, onRemove }: PortentRowProps) => {
  const saveText = useCallback((text: string) => onChange(portent.id, { text }), [onChange, portent.id]);
  const text = useDebouncedTextField(portent.text, saveText);
  const handleDone = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => void onChange(portent.id, { done: e.target.checked }),
    [onChange, portent.id],
  );
  const handleRemove = useCallback(() => onRemove(portent.id), [onRemove, portent.id]);

  return (
    <li className="threat-card__portent" data-done={portent.done || undefined}>
      <Checkbox checked={portent.done} onChange={handleDone} aria-label={`Portent ${position} happened`} />
      <Field aria-label={`Portent ${position}`} value={text.value} onChange={text.onChange} onBlur={text.onBlur} max={200} />
      <Tooltip content="Remove portent">
        <Button
          variant="ghost"
          size="sm"
          icon={<Icon name="trash" size="small" />}
          onPress={handleRemove}
          aria-label={`Remove portent ${position}`}
        />
      </Tooltip>
    </li>
  );
};
