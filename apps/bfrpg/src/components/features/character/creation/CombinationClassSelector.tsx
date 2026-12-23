import { Select } from '@dice-jar/browser';
import Card from '@/components/ui/core/display/Card';
import Typography from '@/components/ui/core/display/Typography';
import Badge from '@/components/ui/core/display/Badge';
import { Icon } from '@/components/ui/core/display/Icon';
import type { Character } from '@/types';
import { COMBINATION_CLASSES } from '@/constants';
import { memo } from 'react';
import { getClassById } from '@/utils';
import './CombinationClassSelector.css';

interface CombinationClassSelectorProps {
  character: Character;
  onCombinationChange: (combinationClassId: string) => void;
  raceAllowedClasses?: string[] | undefined;
}

function CombinationClassSelectorComponent({ character, onCombinationChange, raceAllowedClasses }: CombinationClassSelectorProps) {
  // Filter combination classes based on race restrictions
  const availableCombinationClasses = raceAllowedClasses
    ? COMBINATION_CLASSES.filter((combo) => raceAllowedClasses.includes(combo.id))
    : COMBINATION_CLASSES;

  const combinationClassOptions = availableCombinationClasses.map((combo) => ({
    value: combo.id,
    label: combo.name,
  }));

  const selectedCombination = availableCombinationClasses.find((combo) => combo.id === character.class);

  const selectedClassData = character.class ? getClassById(character.class) : null;

  return (
    <section aria-labelledby="combination-classes-heading" className="step-block">
      <Typography variant="sectionHeading" id="combination-classes-heading">
        Combination Classes
      </Typography>

      <Card variant="standard" className="step-card">
        <Select
          visible
          label="Select Combination Class"
          value={character.class || ''}
          onChange={onCombinationChange}
          options={combinationClassOptions}
          placeholder="Choose a combination class"
          required
          aria-describedby={selectedCombination ? 'combination-class-details' : undefined}
        />
      </Card>

      {selectedCombination && selectedClassData && (
        <Card variant="info" id="combination-class-details">
          <div aria-labelledby="combination-class-info-heading">
            <Typography variant="infoHeading" as="h5" className="info-title" id="combination-class-info-heading">
              <Icon name="star" size="md" aria-hidden={true} />
              {selectedCombination.name}
              <Badge variant="combination">Combination</Badge>
            </Typography>

            <div className="detail-intro">
              <Typography variant="description">{selectedCombination.description}</Typography>
            </div>

            <div className="detail-intro">
              <Typography variant="description">{selectedClassData.description}</Typography>
            </div>

            <Card variant="nested" className="combo-nested">
              <Typography variant="subHeading" as="h6">
                <Icon name="briefcase" size="sm" />
                Base Classes Combined
              </Typography>
              <div className="tag-list">
                {selectedCombination.baseClasses.map((className, index) => (
                  <Badge key={index} variant="status" className="combo-badge">
                    {className}
                  </Badge>
                ))}
              </div>
            </Card>

            {selectedClassData.specialAbilities && selectedClassData.specialAbilities.length > 0 && (
              <Card variant="nested">
                <Typography variant="subHeading" as="h6">
                  <Icon name="star" size="sm" />
                  Special Abilities
                </Typography>
                <ul className="combo-abilities">
                  {selectedClassData.specialAbilities.map((ability, index) => (
                    <li key={index}>
                      <Typography variant="body">{ability.name}</Typography>
                      <Typography variant="description" color="secondary">
                        {ability.description}
                      </Typography>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
        </Card>
      )}
    </section>
  );
}

export const CombinationClassSelector = memo(CombinationClassSelectorComponent);
