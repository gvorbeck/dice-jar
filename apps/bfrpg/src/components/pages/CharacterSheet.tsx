import { useParams } from 'react-router-dom';
import { useLatest, useSiteTitle } from '@dice-jar/browser';
import { SITE } from '@/lib/site';
import { useMemo, useCallback } from 'react';
import { allClasses } from '@/data';
import { Breadcrumb, HorizontalRule } from '@/components/ui/composite';
import { PageWrapper } from '@/components/ui/core/layout';
import { LoadingState } from '@/components/ui/core/feedback';
import Callout from '@/components/ui/core/feedback/Callout';
import { Typography } from '@/components/ui/core/display';
import AttackBonuses from '@/components/features/character/sheet/AttackBonuses';
import HitPoints from '@/components/features/character/sheet/HitPoints';
import SavingThrows from '@/components/features/character/sheet/SavingThrows';
import ThiefSkills from '@/components/features/character/sheet/ClassSkills';
import CharacterDefense from '@/components/features/character/sheet/CharacterDefense';
import SpecialsRestrictions from '@/components/features/character/sheet/SpecialsRestrictions';
import CoinPurse from '@/components/features/character/sheet/CoinPurse';
import Weight from '@/components/features/character/sheet/Weight';
import Spells from '@/components/features/character/sheet/Spells';
import ExperiencePoints from '@/components/features/character/sheet/ExperiencePoints';
import AbilityScores from '@/components/features/character/sheet/AbilityScores';
import Hero from '@/components/features/character/sheet/Hero';
import Equipment from '@/components/features/character/sheet/Equipment';
import CharacterDescription from '@/components/features/character/sheet/CharacterDescription';
import ScrollCreation from '@/components/features/character/sheet/scroll-creation/ScrollCreation';
import { useEnhancedCharacterSheet } from '@/hooks/queries/useEnhancedQueries';
import { useCharacterMutations } from '@/hooks/mutations/useEnhancedMutations';
import { useDiceRoller } from '@/hooks/dice/useDiceRoller';
import { useAppData } from '@/hooks/data/useAppData';
import type { Character, Equipment as EquipmentItem } from '@/types';
import { canCastSpells, hasCantrips, hasSpells, calculateModifier, getClassById, hasCustomClasses } from '@/utils';
import './CharacterSheet.css';

export default function CharacterSheet() {
  useAppData();
  const params = useParams<{ userId: string; characterId: string }>();

  // Use the enhanced character sheet hook and mutations
  const characterQuery = useEnhancedCharacterSheet(params?.userId || '', params?.characterId || '');
  const { saveCharacter, isSaving } = useCharacterMutations();

  const character = characterQuery.data?.character;
  const isOwner = characterQuery.data?.isOwner || false;
  const loading = characterQuery.isLoading;
  useSiteTitle(SITE, character?.name || 'Character');
  const error = characterQuery.error;

  // Use the dice roller hook
  const { DiceRollerFAB, DiceRollerModal } = useDiceRoller();

  const breadcrumbItems = useMemo(
    () => [
      { label: 'Home', href: '/' },
      { label: character?.name || 'Character', current: true },
    ],
    [character?.name],
  );

  // Check if character has any classes with skills
  const characterClass = character?.class;
  const hasSkills = useMemo(() => {
    if (!characterClass) return false;

    const classData = getClassById(characterClass);
    return classData?.skills !== undefined;
  }, [characterClass]);

  // Extract params to match compiler's inferred dependencies
  const userId = params?.userId;
  const characterId = params?.characterId;

  // Base handler for saving character changes
  const handleCharacterChange = useCallback(
    (updatedCharacter: Character) => {
      if (userId && characterId) {
        saveCharacter({
          userId,
          character: updatedCharacter,
          characterId,
        });
      }
    },
    [saveCharacter, userId, characterId],
  );

  // Generic field update helper - reduces boilerplate for simple field updates
  const updateCharacterField = useCallback(
    <K extends keyof Character>(field: K, value: Character[K]) => {
      if (!character) return;
      handleCharacterChange({ ...character, [field]: value });
    },
    [character, handleCharacterChange],
  );

  // Handle XP changes
  const handleXPChange = useCallback((newXP: number) => updateCharacterField('xp', newXP), [updateCharacterField]);

  // Handle ability score changes
  const handleAbilityChange = useCallback(
    (abilityKey: string, value: number) => {
      if (!character) return;
      handleCharacterChange({
        ...character,
        abilities: {
          ...character.abilities,
          [abilityKey]: {
            value,
            modifier: calculateModifier(value),
          },
        },
      });
    },
    [character, handleCharacterChange],
  );

  // Handle HP changes
  const handleCurrentHPChange = useCallback(
    (value: number) => {
      if (!character) return;
      handleCharacterChange({
        ...character,
        hp: { ...character.hp, current: value },
      });
    },
    [character, handleCharacterChange],
  );

  // Handle currency changes
  const handleCurrencyChange = useCallback(
    (updates: Partial<Character['currency']>) => {
      if (!character) return;
      handleCharacterChange({
        ...character,
        currency: { ...character.currency, ...updates },
      });
    },
    [character, handleCharacterChange],
  );

  // Handle equipment updates. A purchase brings the new currency, and item and gold save together.
  // An Undo toast calls this later, so it reads the character as it is then: an older copy would save back the gold spent since.
  const latestCharacter = useLatest(character);
  const handleEquipmentChange = useCallback(
    (newEquipment: EquipmentItem[], currency?: Character['currency']) => {
      const current = latestCharacter.current;
      if (!current) return;
      handleCharacterChange({ ...current, equipment: newEquipment, ...(currency && { currency }) });
    },
    [latestCharacter, handleCharacterChange],
  );

  // Handle HP notes change
  const handleHPNotesChange = useCallback(
    (desc: string) => {
      if (!character) return;
      handleCharacterChange({
        ...character,
        hp: { ...character.hp, desc },
      });
    },
    [character, handleCharacterChange],
  );

  // Handle character description change
  const handleDescriptionChange = useCallback((desc: string) => updateCharacterField('desc', desc), [updateCharacterField]);

  // Data loading is now handled by useFirebaseSheet hook
  if (loading) {
    return <LoadingState message="Loading character..." />;
  }

  if (error) {
    return (
      <PageWrapper>
        <h1 className="sr-only">Character sheet</h1>
        <Callout variant="error" title="Error loading character">
          {error?.message || 'An unexpected error occurred'}
        </Callout>
      </PageWrapper>
    );
  }

  if (!character) {
    return (
      <PageWrapper>
        <h1 className="sr-only">Character sheet</h1>
        <Callout variant="warning" title="Character not found">
          The character you're looking for doesn't exist or has been deleted.
        </Callout>
      </PageWrapper>
    );
  }

  // The owner of a custom class keeps the section with no spells, to create the first one.
  const canStartSpells = Boolean(isOwner) && hasCustomClasses(character);
  const hasSpellsSection = hasSpells(character) || hasCantrips(character) || canCastSpells(character) || canStartSpells;

  // Development-only character logging

  return (
    <>
      <PageWrapper className="sheet-page">
        <header className="sheet-head">
          <div>
            <Breadcrumb items={breadcrumbItems} />
            {isSaving && <LoadingState message="Saving..." variant="overlay" />}
          </div>
        </header>

        {/* Hero section with character avatar and basic info */}
        <Hero character={character} editable={!!isOwner} onCharacterChange={handleCharacterChange} />

        {/* Character Sheet Content */}
        <div className="sheet-body">
          {/* Main Character Stats Grid */}
          <div className="sheet-stats">
            {/* Ability Scores */}
            <section aria-labelledby="ability-scores-heading">
              <h2 id="ability-scores-heading" className="sr-only">
                Ability Scores
              </h2>
              <AbilityScores character={character} editable={!!isOwner} onAbilityChange={handleAbilityChange} />
            </section>

            {/* Experience and Combat Stats */}
            <section aria-labelledby="character-stats-heading">
              <Typography variant="h2" as="h2" id="character-stats-heading" className="sr-only">
                Character Statistics
              </Typography>

              {/* Masonry-style layout for cards */}
              <div className="sheet-masonry">
                <div className="sheet-cell">
                  <ExperiencePoints
                    character={character}
                    classes={allClasses}
                    editable={!!isOwner}
                    onChange={handleXPChange}
                    onCharacterChange={handleCharacterChange}
                  />
                </div>
                <div className="sheet-cell">
                  <HitPoints
                    character={character}
                    editable={!!isOwner}
                    onCurrentHPChange={handleCurrentHPChange}
                    onHPNotesChange={handleHPNotesChange}
                  />
                </div>
                <div className="sheet-cell">
                  <SavingThrows character={character} />
                </div>
                {hasSkills && (
                  <div className="sheet-cell">
                    <ThiefSkills character={character} />
                  </div>
                )}
                <div className="sheet-cell">
                  <AttackBonuses character={character} />
                </div>{' '}
                <div className="sheet-cell">
                  <CharacterDefense character={character} />
                </div>
                <div className="sheet-cell">
                  <SpecialsRestrictions character={character} isOwner={isOwner} onCharacterChange={handleCharacterChange} />
                </div>
              </div>
            </section>
          </div>

          {/* Horizontal Rule */}
          <HorizontalRule />

          {/* Additional Components */}
          <div className="sheet-pair" data-always>
            <div>
              <CoinPurse character={character} editable={!!isOwner} onCurrencyChange={handleCurrencyChange} />
            </div>
            <div>
              <Weight character={character} />
            </div>
          </div>

          {/* Scroll Creation Section - only show for Spellcrafters */}
          {character.class === 'spellcrafter' && (
            <ScrollCreation character={character} onCharacterChange={handleCharacterChange} isOwner={isOwner} />
          )}

          {/* Spells & Equipment Section - side-by-side on larger screens when both present */}
          <div className="sheet-pair" data-split={hasSpellsSection || undefined}>
            {/* Spells & Cantrips Section - only show if character has spells/cantrips or is a custom class that uses magic */}
            {hasSpellsSection && (
              <div>
                <Spells character={character} onCharacterChange={handleCharacterChange} isOwner={isOwner} />
              </div>
            )}

            {/* Equipment Section */}
            <div>
              <Equipment character={character} editable={!!isOwner} onEquipmentChange={handleEquipmentChange} />
            </div>
          </div>

          {/* Horizontal Rule */}
          <HorizontalRule />

          {/* Character Description Section */}
          <CharacterDescription character={character} editable={!!isOwner} onDescriptionChange={handleDescriptionChange} size="lg" />
        </div>

        {/* Dice Roller Modal */}
        <DiceRollerModal />
      </PageWrapper>

      {/* Dice Roller FAB */}
      <DiceRollerFAB />
    </>
  );
}
