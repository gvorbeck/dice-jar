import { forwardRef, useState, useRef, useEffect } from 'react';
import { Button as AriaButton } from 'react-aria-components';
import { Field } from '@dice-jar/browser';
import type { Character } from '@/types';
import { SectionWrapper } from '@/components/ui/core/layout';
import { Icon } from '@/components/ui/core/display';
import { InfoTooltip, SkeletonStatBlock } from '@/components/ui/core/feedback';
import { Typography } from '@/components/ui/core/display';
import { formatModifier, getAbilityScoreCategory } from '@/utils';
import { useDiceRoll } from '@/hooks';
import '@/components/ui/composite/StatCard.css';
import './AbilityScores.css';

interface AbilityScoresProps {
  character?: Character;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  editable?: boolean;
  loading?: boolean;
  onAbilityChange?: (abilityKey: string, value: number) => void;
}

interface AbilityScoreCardProps {
  label: string;
  fullName: string;
  value: number;
  modifier: number;
  rank: 'highest' | 'lowest' | 'middle';
  size?: 'sm' | 'md' | 'lg';
  editable?: boolean;
  onChange?: (value: number) => void;
  onRoll: () => void;
}

const MIN_SCORE = 3;
const MAX_SCORE = 25;

/** The score typed, kept in range; null for an empty box or anything that is not a whole number. */
const readScore = (text: string) => (/^\d+$/.test(text) ? Math.min(MAX_SCORE, Math.max(MIN_SCORE, Number(text))) : null);

const AbilityScoreCard = forwardRef<HTMLDivElement, AbilityScoreCardProps>(
  ({ label, fullName, value, modifier, rank, size = 'md', editable = false, onChange, onRoll }, ref) => {
    // The text in the box while the score is edited; null shows the score.
    const [draft, setDraft] = useState<string | null>(null);
    const openedWith = useRef('');
    const open = () => {
      openedWith.current = String(value);
      setDraft(openedWith.current);
    };
    const editing = draft !== null;
    const box = useRef<HTMLInputElement>(null);
    useEffect(() => {
      if (editing) box.current?.focus();
    }, [editing]);
    // Enter and Escape hand the keyboard back to the edit button; leaving the box another way does not.
    const refocus = useRef(false);
    const editRef = (button: HTMLButtonElement | null) => {
      if (button && refocus.current) {
        refocus.current = false;
        button.focus();
      }
    };

    const finish = (save: boolean) => {
      // Text left as it was saves nothing, or it would undo a change from another device.
      const score = save && draft !== null && draft !== openedWith.current ? readScore(draft) : null;
      if (score !== null && score !== value) onChange?.(score);
      setDraft(null);
    };

    const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key !== 'Enter' && event.key !== 'Escape') return;
      event.preventDefault();
      refocus.current = true;
      finish(event.key === 'Enter');
    };

    const rollLabel = `${label} ${value} ${formatModifier(modifier)} ${fullName}, roll ability check`; // the words on the card come first
    const rollTitle = `${fullName} - Click to roll d20${modifier >= 0 ? '+' : ''}${modifier}`;

    return (
      <div ref={ref} className="stat-card ability-card" data-size={size} data-rank={rank} title={rollTitle}>
        {/* Lies over the whole card, so a press anywhere else on it rolls. */}
        <AriaButton className="ability-card__roll" aria-label={rollLabel} onPress={onRoll} />

        <div className="stat-card__body">
          {/* Label */}
          <Typography variant="bodySmall" color="amber" weight="medium" as="h3" className="stat-card__label">
            {label}
          </Typography>

          {/* Primary Value - with editing support */}
          {draft !== null ? (
            <Field
              className="ability-input"
              aria-label={`${fullName} value`}
              inputMode="numeric"
              inputRef={box}
              value={draft}
              onChange={setDraft}
              onFocus={(e) => e.target.select()}
              onBlur={() => finish(true)}
              onKeyDown={handleInputKeyDown}
            />
          ) : (
            <div className="stat-card__value">{value}</div>
          )}

          {/* Secondary Value (modifier) */}
          <div className="ability-mod">{formatModifier(modifier)}</div>
        </div>

        {editable && draft === null && (
          <AriaButton ref={editRef} className="ability-card__edit" aria-label={`Edit ${fullName}`} onPress={open}>
            <Icon name="edit" size="xs" aria-hidden={true} />
          </AriaButton>
        )}
      </div>
    );
  },
);

AbilityScoreCard.displayName = 'AbilityScoreCard';

const AbilityScores = forwardRef<HTMLDivElement, AbilityScoresProps>(
  ({ character, className = '', size = 'md', editable = false, loading = false, onAbilityChange }, ref) => {
    const { rollAbility } = useDiceRoll();

    // Show skeleton while loading
    if (loading || !character) {
      return (
        <SectionWrapper ref={ref} title="Ability Scores" size={size} className={className}>
          <SkeletonStatBlock stats={6} showTitle={false} label="Loading ability scores..." />
        </SectionWrapper>
      );
    }

    const abilities = [
      { key: 'strength', label: 'STR', fullName: 'Strength' },
      { key: 'dexterity', label: 'DEX', fullName: 'Dexterity' },
      { key: 'constitution', label: 'CON', fullName: 'Constitution' },
      { key: 'intelligence', label: 'INT', fullName: 'Intelligence' },
      { key: 'wisdom', label: 'WIS', fullName: 'Wisdom' },
      { key: 'charisma', label: 'CHA', fullName: 'Charisma' },
    ] as const;

    const allScores = abilities.map(({ key }) => character.abilities[key].value);

    const handleAbilityChange = (abilityKey: string) => (newValue: number) => {
      if (onAbilityChange) {
        onAbilityChange(abilityKey, newValue);
      }
    };

    const tooltip = editable ? 'Click a score to roll d20 + modifier • Use its pencil to edit it' : 'Click a score to roll d20 + modifier';

    const titleWithTooltip = (
      <div className="icon__heading">
        <span id="ability-scores-heading">Ability Scores</span>
        <InfoTooltip content={tooltip} />
      </div>
    );

    return (
      <SectionWrapper ref={ref} title={titleWithTooltip} size={size} className={className}>
        {/* Ability Scores Grid */}
        <div className="sheet-pad" data-size={size}>
          <div className="ability-grid">
            {abilities.map(({ key, label, fullName }) => {
              const ability = character.abilities[key];
              const scoreCategory = getAbilityScoreCategory(ability.value, allScores);
              const rank = scoreCategory === 'highest' || scoreCategory === 'lowest' ? scoreCategory : 'middle';

              return (
                <AbilityScoreCard
                  key={key}
                  label={label}
                  fullName={fullName}
                  value={ability.value}
                  modifier={ability.modifier}
                  rank={rank}
                  size={size}
                  editable={editable}
                  {...(editable && { onChange: handleAbilityChange(key) })}
                  onRoll={() => rollAbility(fullName, ability.modifier)}
                />
              );
            })}
          </div>
        </div>
      </SectionWrapper>
    );
  },
);

AbilityScores.displayName = 'AbilityScores';

export default AbilityScores;
