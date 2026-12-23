import { Select } from '@dice-jar/browser';
import Card from '@/components/ui/core/display/Card';
import Typography from '@/components/ui/core/display/Typography';
import Badge from '@/components/ui/core/display/Badge';
import { Icon } from '@/components/ui/core/display/Icon';
import { MarkdownText } from '@/components/ui/composite/MarkdownText';
import { LoadingState } from '@/components/ui/core/feedback/LoadingState';
import type { Character, Spell } from '@/types';
import { memo } from 'react';
import './SpellSelector.css';

interface SpellSelectorProps {
  character: Character;
  availableSpells: Spell[];
  onSpellChange: (spellName: string) => void;
  title: string;
  description: string;
  detailsId: string;
  isLoading?: boolean;
}

function SpellSelectorComponent({
  character,
  availableSpells,
  onSpellChange,
  title,
  description,
  detailsId,
  isLoading = false,
}: SpellSelectorProps) {
  const spellOptions = availableSpells.map((spell) => ({
    value: spell.name,
    label: spell.name,
  }));

  const selectedSpell = character.spells && character.spells.length > 0 ? character.spells[0]?.name || '' : '';

  const renderSpellDetails = (spell: Spell) => (
    <div aria-labelledby={`${detailsId}-info-heading`}>
      <Typography variant="infoHeading" as="h5" className="info-title" id={`${detailsId}-info-heading`}>
        <Icon name="star" size="md" aria-hidden={true} />
        {spell.name}
        <Badge variant="status">Level 1</Badge>
      </Typography>

      <div className="spell-facts">
        <Card variant="nested">
          <Typography variant="subHeading" as="h6">
            <Icon name="map-pin" size="sm" aria-hidden={true} />
            Range
          </Typography>
          <Typography
            variant="helper"
            color="primary"
            aria-label={`Spell range: ${spell.range}. This determines how far you can cast the spell from your location.`}
          >
            {spell.range}
          </Typography>
        </Card>
        <Card variant="nested">
          <Typography variant="subHeading" as="h6">
            <Icon name="clock" size="sm" aria-hidden={true} />
            Duration
          </Typography>
          <Typography
            variant="helper"
            color="primary"
            aria-label={`Spell duration: ${spell.duration}. This is how long the spell's effects last.`}
          >
            {spell.duration}
          </Typography>
        </Card>
      </div>

      <Card variant="nested">
        <Typography variant="subHeadingSpaced" as="h6">
          <Icon name="info" size="sm" aria-hidden={true} />
          Description
        </Typography>
        <Typography variant="description">{spell.description}</Typography>
      </Card>
    </div>
  );

  return (
    <section aria-labelledby={`${detailsId}-heading`} className="step-block">
      <Typography variant="sectionHeading" as="h4" id={`${detailsId}-heading`} color="zinc" className="spell-pick-title">
        {title}
      </Typography>
      <MarkdownText content={description} variant="caption" className="spell-pick-about" />

      <Card variant="standard" className="step-card">
        {isLoading ? (
          <LoadingState variant="inline" message="Loading spells..." className="spell-pick-loading" />
        ) : (
          <>
            <Select
              visible
              label="Choose your starting spell"
              value={selectedSpell}
              onChange={onSpellChange}
              options={spellOptions}
              placeholder="Choose a spell"
              required
              aria-describedby={selectedSpell ? `${detailsId}-details ${detailsId}-spell-help` : `${detailsId}-spell-help`}
              hint="This spell will be available to cast once per day at 1st level"
            />

            {/* Hidden helper text for screen readers */}
            <div id={`${detailsId}-spell-help`} className="sr-only">
              Your starting spell depends on your class and intelligence modifier. This spell can be cast once per day and will be added to
              your spellbook.
            </div>
          </>
        )}
      </Card>

      {selectedSpell && character.spells && character.spells.length > 0 && (
        <Card variant="info" id={`${detailsId}-details`}>
          {character.spells[0] && renderSpellDetails(character.spells[0])}
        </Card>
      )}
    </section>
  );
}

export const SpellSelector = memo(SpellSelectorComponent);
