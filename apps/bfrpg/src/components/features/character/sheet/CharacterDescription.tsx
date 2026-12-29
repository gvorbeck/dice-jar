import { CLEAR } from '@/components/ui/core/primitives/ClearIcon';

import { SectionWrapper } from '@/components/ui/core/layout';
import { Field } from '@dice-jar/browser';
import type { Character } from '@/types';
import { useDebouncedTextField } from '@/hooks';
import './CharacterDescription.css';

interface CharacterDescriptionProps {
  character: Character;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  editable?: boolean;
  onDescriptionChange?: (value: string) => void;
}

export default function CharacterDescription({
  character,
  className = '',
  size = 'md',
  editable = false,
  onDescriptionChange,
}: CharacterDescriptionProps) {
  // Saves after typing pauses, and at once on blur
  const debouncedDescription = useDebouncedTextField(character.desc || '', async (value) => onDescriptionChange?.(value), 500);

  return (
    <SectionWrapper title="Character Description" size={size} className={className}>
      <div className="desc-body">
        {editable ? (
          <Field
            value={debouncedDescription.value}
            onChange={debouncedDescription.onChange}
            onBlur={debouncedDescription.onBlur}
            placeholder="Write your character's backstory, personality, appearance, notes, and anything else you'd like to remember..."
            max={5000}
            data-size={size === 'lg' ? 'md' : 'sm'}
            rows={size === 'lg' ? 12 : size === 'md' ? 8 : 6}
            aria-label="Character description and notes"
            className="note-input"
            data-resize="vertical"
            clearable={CLEAR}
            area
          />
        ) : (
          character.desc && <div className="desc-text">{character.desc}</div>
        )}

        {editable && (
          <div className="note-foot">
            <span>{debouncedDescription.value.length} / 5000 characters</span>
            <span>{debouncedDescription.isPending ? 'Saving...' : 'Saves automatically after you stop typing (500ms)'}</span>
          </div>
        )}
      </div>
    </SectionWrapper>
  );
}
