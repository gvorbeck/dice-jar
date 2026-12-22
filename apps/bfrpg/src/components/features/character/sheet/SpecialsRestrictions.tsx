import { Button, Tabs, TabList, Tab, TabPanels, TabPanel } from '@dice-jar/browser';
import { useMemo, useState } from 'react';
import { type DescriptionItem, SkillDescriptionItem } from '@/components/ui/composite';
import { SectionWrapper } from '@/components/ui/core/layout';
import { Card } from '@/components/ui/core/display';
import { Callout } from '@/components/ui/core/feedback';
import { Icon } from '@/components/ui';
import { LanguageEditModal } from '@/components/modals';
import type { Character } from '@/types';
import { getRaceById, getClassById } from '@/utils';
import './SpecialsRestrictions.css';

interface SpecialsRestrictionsProps {
  character: Character;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  isOwner?: boolean;
  onCharacterChange?: (character: Character) => void;
}

export default function SpecialsRestrictions({
  character,
  className = '',
  size = 'md',
  isOwner = false,
  onCharacterChange,
}: SpecialsRestrictionsProps) {
  const [isLanguageModalOpen, setIsLanguageModalOpen] = useState(false);
  const race = useMemo(() => {
    return getRaceById(character.race);
  }, [character.race]);

  const classes = useMemo(() => {
    const classData = getClassById(character.class);
    return classData ? [classData] : [];
  }, [character.class]);

  const raceItems = useMemo((): DescriptionItem[] => {
    const items: DescriptionItem[] = [];

    if (race?.specialAbilities?.length) {
      race.specialAbilities.forEach((ability) => {
        items.push({
          label: ability.name,
          children: ability.description,
        });
      });
    }

    if (race?.prohibitedWeapons?.length) {
      items.push({
        label: 'Weapon Restrictions',
        children: race.prohibitedWeapons.includes('large')
          ? 'May not employ Large weapons, and must wield Medium weapons with both hands'
          : 'May not employ two-handed swords, polearms or longbows',
      });
    }

    return items;
  }, [race]);

  const classItems = useMemo((): DescriptionItem[] => {
    const items: DescriptionItem[] = [];

    classes.forEach((charClass) => {
      if (charClass?.specialAbilities?.length) {
        charClass.specialAbilities.forEach((ability) => {
          items.push({
            label: ability.name,
            children: ability.description,
          });
        });
      }
    });

    return items;
  }, [classes]);

  const languageItems = useMemo((): DescriptionItem[] => {
    const items: DescriptionItem[] = [];

    // Get all unique languages from race and character
    const allLanguages = new Set<string>();

    // Add race languages
    if (race?.languages?.length) {
      race.languages.forEach((lang) => allLanguages.add(lang));
    }

    // Add character languages
    if (character.languages?.length) {
      character.languages.forEach((lang) => allLanguages.add(lang));
    }

    // Convert to sorted array and create items
    const sortedLanguages = Array.from(allLanguages).sort();

    if (sortedLanguages.length > 0) {
      items.push({
        label: 'Known Languages',
        children: sortedLanguages.join(', '),
      });
    }

    return items;
  }, [race, character.languages]);

  const availableTabs = useMemo(() => {
    const tabs = [];
    if (race) tabs.push('race');
    if (classes.length > 0) tabs.push('class');
    tabs.push('languages');
    return tabs;
  }, [race, classes.length]);

  return (
    <SectionWrapper title="Restrictions & Special Abilities" size={size} className={className}>
      {/* Tabs inside the component */}
      <Tabs defaultValue={availableTabs[0]!}>
        <div className="specials-tabs">
          <TabList aria-label="Restrictions & Special Abilities">
            {race && <Tab value="race">{race.name}</Tab>}
            {classes.length > 0 && <Tab value="class">{classes.length === 1 ? classes[0]?.name : 'Classes'}</Tab>}
            <Tab value="languages">Languages</Tab>
          </TabList>
        </div>

        {/* Fixed height scrollable content area to prevent masonry reflow */}
        <div className="specials-scroll">
          <TabPanels>
            {race && (
              <TabPanel value="race">
                <div className="specials-panel">
                  {raceItems.length > 0 ? (
                    raceItems.map((item, index) => (
                      <Card key={index} variant="standard" hover>
                        <SkillDescriptionItem title={String(item.label)} description={item.children} variant="decorated" />
                      </Card>
                    ))
                  ) : (
                    <Callout variant="neutral" title="No Restrictions">
                      No special abilities or restrictions for this race.
                    </Callout>
                  )}
                </div>
              </TabPanel>
            )}

            {classes.length > 0 && (
              <TabPanel value="class">
                <div className="specials-panel">
                  {classItems.length > 0 ? (
                    classItems.map((item, index) => (
                      <Card key={index} variant="standard" hover>
                        <SkillDescriptionItem title={String(item.label)} description={item.children} variant="decorated" />
                      </Card>
                    ))
                  ) : (
                    <Callout variant="neutral" title="No Restrictions">
                      {`No special abilities or restrictions for ${classes.length === 1 ? 'this class' : 'these classes'}.`}
                    </Callout>
                  )}
                </div>
              </TabPanel>
            )}

            <TabPanel value="languages">
              <div className="specials-panel">
                {languageItems.length > 0 ? (
                  languageItems.map((item, index) => (
                    <Card key={index} variant="standard" hover>
                      <SkillDescriptionItem title={String(item.label)} description={item.children} variant="decorated" color="lime" />
                    </Card>
                  ))
                ) : (
                  <Callout variant="neutral" title="No Languages">
                    No languages have been specified for this character.
                  </Callout>
                )}

                {/* Edit Languages Button */}
                {isOwner && onCharacterChange && (
                  <div className="specials-edit">
                    <Button
                      variant="secondary"
                      size="sm"
                      onPress={() => setIsLanguageModalOpen(true)}
                      icon={<Icon name="edit" size="xs" />}
                    >
                      Edit Languages
                    </Button>
                  </div>
                )}
              </div>
            </TabPanel>
          </TabPanels>
        </div>
      </Tabs>

      {/* Language Editing Modal */}
      {onCharacterChange && (
        <LanguageEditModal
          isOpen={isLanguageModalOpen}
          onClose={() => setIsLanguageModalOpen(false)}
          character={character}
          onCharacterChange={onCharacterChange}
        />
      )}
    </SectionWrapper>
  );
}
