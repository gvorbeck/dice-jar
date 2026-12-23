import { useModal } from '@/hooks';
import { useToast, Button, EmptyState } from '@dice-jar/browser';
import type { Character, Spell, Cantrip } from '@/types';
import { SectionWrapper, Accordion } from '@/components/ui/core/layout';
import { Card, Typography } from '@/components/ui/core/display';

import { SectionHeader, Icon } from '@/components/ui';
import type { StatusDotColor } from '@/components/ui/composite/StatusDot';
import { SkeletonList } from '@/components/ui/core/feedback';
import { Modal } from '@/components/modals';
import CantripSelector from '@/components/features/character/shared/CantripSelector';
import SpellDetails from '@/components/domain/spells/SpellDetails';
import { TurnUndeadSection } from '@/components/features/character/shared';
import MUAddSpellModal from '@/components/features/character/modals/MUAddSpellModal';
import { CustomSpellModal } from '@/components/modals/LazyModals';
import PreparedSpellsSection from './spells/PreparedSpellsSection';
import SpellSlotDisplay from './spells/SpellSlotDisplay';
import { useSpellData } from './spells/hooks/useSpellData';
import { useClericSpells } from './spells/hooks/useClericSpells';
import { useSpellPreparation } from './spells/hooks/useSpellPreparation';
import { hasTurnUndeadAbility, getSpellLevel, hasCustomClasses, canUseCantrips } from '@/utils';
import './Spells.css';

interface SpellsProps {
  character?: Character;
  onCharacterChange?: (character: Character) => void;
  isOwner?: boolean;
  loading?: boolean;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

interface SpellWithLevel extends Spell {
  spellLevel: number;
  uniqueKey: string;
  [key: string]: unknown;
}

interface CantripWithLevel extends Cantrip {
  spellLevel: 0;
  uniqueKey: string;
  [key: string]: unknown;
}

type DisplayableSpell = SpellWithLevel | CantripWithLevel;

interface SpellSectionProps {
  title: string;
  items: DisplayableSpell[];
  dotColor?: StatusDotColor;
  usageDescription?: string;
  emptyStateMessage: string;
  editButtonText?: string | undefined;
  onEditClick?: (() => void) | undefined;
  canEdit: boolean;
  showSearch?: boolean;
  renderItem: (spell: DisplayableSpell) => React.ReactNode;
}

// Moved outside component to avoid re-creation during render
const SpellSection = ({
  title,
  items,
  dotColor,
  usageDescription,
  emptyStateMessage,
  editButtonText,
  onEditClick,
  canEdit,
  showSearch = false,
  renderItem,
}: SpellSectionProps) => (
  <section
    className="spell-section"
    data-add={editButtonText?.includes('Add') || undefined}
    aria-labelledby={`${title.toLowerCase().replace(/\s+/g, '-')}-heading`}
  >
    <SectionHeader
      level={3}
      title={
        <span className="spell-heading" id={`${title.toLowerCase().replace(/\s+/g, '-')}-heading`}>
          {title}
          {items.length > 0 && (
            <span className="spell-count" aria-label={`${items.length} ${title.toLowerCase()}`}>
              ({items.length})
            </span>
          )}
        </span>
      }
      {...(dotColor && { dotColor })}
      extra={
        canEdit && editButtonText && onEditClick ? (
          <Button
            size="sm"
            variant="secondary"
            onPress={onEditClick}
            icon={<Icon name={editButtonText.includes('Add') ? 'plus' : 'edit'} size="sm" />}
          >
            {editButtonText}
          </Button>
        ) : undefined
      }
    />

    {usageDescription && (
      <Typography variant="caption" className="spell-usage">
        {usageDescription}
      </Typography>
    )}

    {items.length > 0 ? (
      <Accordion items={items} sortBy="name" labelProperty="name" showSearch={showSearch} renderItem={renderItem} showCounts={false} />
    ) : (
      <Card variant="standard" size="compact" className="spell-empty">
        <EmptyState>
          <Typography variant="body">{emptyStateMessage}</Typography>
        </EmptyState>
      </Card>
    )}
  </section>
);

export default function Spells({
  character,
  onCharacterChange,
  isOwner = false,
  loading = false,
  className = '',
  size = 'md',
}: SpellsProps) {
  const cantripModal = useModal();
  const addSpellModal = useModal();
  const customSpellModal = useModal();
  const { addToast } = useToast();

  // Use extracted hooks for spell data processing
  const { knownSpells, cantrips, spellSlots, spellSystemInfo, canCast, spellSystemType } = useSpellData(character);

  // Load available spells for cleric-type characters
  const { availableSpells, loadingSpells } = useClericSpells(character, spellSystemType, spellSlots);

  // Handle spell preparation for clerics
  const { preparedSpells, handleSpellPreparation, clearSpellPreparation, removeSpell, getPreparedSpellForSlot } = useSpellPreparation({
    character,
    onCharacterChange,
    availableSpells,
  });

  // Show skeleton while loading
  if (loading || !character) {
    return (
      <SectionWrapper title="Spells" size={size} className={className}>
        <SkeletonList items={4} showAvatar={false} label="Loading spells..." />
      </SectionWrapper>
    );
  }

  // A custom class casts once it has a spell, so its owner keeps the panel to create the first one.
  const canEdit = Boolean(isOwner && onCharacterChange);
  if (!canCast && !hasTurnUndeadAbility(character) && !(hasCustomClasses(character) && canEdit)) {
    return null;
  }

  // Computed values
  const showCantrips = character.settings?.showCantrips !== false; // Default to true if not set
  const hasSpellSlots = Object.keys(spellSlots).length > 0;
  const hasTurnUndead = hasTurnUndeadAbility(character);
  const hasAnySpells =
    knownSpells.length > 0 || (showCantrips && cantrips.length > 0) || preparedSpells.length > 0 || hasSpellSlots || hasTurnUndead;
  const isMagicUser = spellSystemType === 'magic-user' || spellSystemType === 'custom';
  const isClericType = spellSystemType === 'cleric';

  const renderSpell = (spell: DisplayableSpell) => <SpellDetails spell={spell} />;
  // Read Magic is given by the class, so it is not on the character and has no Remove button.
  const storedSpells = (character.spells ?? [])
    .map((spell, index) => ({
      ...spell,
      spellLevel: getSpellLevel(spell, character.class),
      uniqueKey: `${spell.name}-${index}`,
      storedIndex: index,
    }))
    .filter((spell) => !spell.preparation);
  const renderOwnSpell = (spell: DisplayableSpell) => {
    const at = typeof spell['storedIndex'] === 'number' ? spell['storedIndex'] : undefined;
    const handleRemove = () => at !== undefined && removeSpell(at);
    return (
      <>
        <SpellDetails spell={spell} />
        {canEdit && at !== undefined && (
          <Button onPress={handleRemove} variant="secondary" size="sm" aria-label={`Remove ${spell.name}`}>
            Remove
          </Button>
        )}
      </>
    );
  };

  const handleCustomSpellAdd = (newSpell: Spell) => {
    const updatedSpells = [...(character.spells || []), newSpell];
    onCharacterChange!({
      ...character,
      spells: updatedSpells,
    });
    const level = getSpellLevel(newSpell, character.class);
    if (level === 0) {
      addToast(`Custom spell "${newSpell.name}" is saved. It does not show, because it is not a spell for this class.`, 'info');
    } else if (isClericType && !spellSlots[level]) {
      addToast(`Custom spell "${newSpell.name}" is saved. It shows when this class has a level ${level} spell slot.`, 'info');
    } else {
      addToast(`Custom spell "${newSpell.name}" has been added to your spellbook!`, 'success');
    }
  };
  const handleSpellsAdd = (newSpells: Spell[]) => {
    const updatedSpells = [...(character.spells || []), ...newSpells];
    onCharacterChange!({
      ...character,
      spells: updatedSpells,
    });
  };
  return (
    <SectionWrapper
      title="Spells & Cantrips"
      tools={
        canEdit && (
          <div className="section-tools">
            <Button onPress={customSpellModal.open} variant="primary" size="sm" aria-label="Create custom spell">
              Create Custom
            </Button>
          </div>
        )
      }
      size={size}
      className={className}
    >
      <div className="spells-body">
        {hasAnySpells ? (
          <div>
            {/* Spell Slots */}
            <SpellSlotDisplay spellSlots={spellSlots} />

            {/* Known Spells (Magic-User types) */}
            {isMagicUser && (
              <SpellSection
                title="Known Spells"
                items={knownSpells}
                usageDescription="Daily Usage: Limited by spell slots shown above"
                emptyStateMessage={`No spells known yet.${canEdit ? " Click 'Add Spell' to learn your first spell." : ''}`}
                editButtonText={canEdit ? 'Add Spell' : undefined}
                onEditClick={canEdit ? addSpellModal.open : undefined}
                canEdit={!!canEdit}
                showSearch={false}
                renderItem={renderOwnSpell}
              />
            )}

            {/* Prepared Spells (Cleric types) */}
            {isClericType && character && (
              <PreparedSpellsSection
                character={character}
                spellSlots={spellSlots}
                availableSpells={availableSpells}
                loadingSpells={loadingSpells}
                canEdit={canEdit}
                preparedSpells={preparedSpells}
                onSpellPreparation={handleSpellPreparation}
                onClearPreparation={clearSpellPreparation}
                getPreparedSpellForSlot={getPreparedSpellForSlot}
              />
            )}

            {/* A Cleric prepares from slots, so custom spells need their own list */}
            {isClericType && storedSpells.length > 0 && (
              <SpellSection
                title="Custom Spells"
                items={storedSpells}
                emptyStateMessage=""
                canEdit={canEdit}
                showSearch={false}
                renderItem={renderOwnSpell}
              />
            )}

            {/* Cantrips/Orisons */}
            {showCantrips && spellSystemInfo && canUseCantrips(character) && (
              <SpellSection
                title={spellSystemInfo.spellType}
                items={cantrips}
                dotColor="blue"
                usageDescription={`Daily Uses: Level + ${spellSystemInfo.abilityBonus} • No preparation required`}
                emptyStateMessage={`No ${spellSystemInfo.spellTypeLower} known yet.${
                  canEdit ? ` Click 'Edit ${spellSystemInfo.spellType}' to add some.` : ''
                }`}
                editButtonText={canEdit ? `Edit ${spellSystemInfo.spellType}` : undefined}
                onEditClick={canEdit ? cantripModal.open : undefined}
                canEdit={canEdit}
                showSearch={false}
                renderItem={renderSpell}
              />
            )}

            {/* Turn Undead */}
            {hasTurnUndead && <TurnUndeadSection />}
          </div>
        ) : (
          <div className="spells-none" role="status" aria-live="polite">
            <Typography variant="body">No spells known</Typography>
            <Typography variant="helper">This character doesn't know any spells yet.</Typography>
          </div>
        )}
      </div>

      {/* Cantrip Edit Modal */}
      {canEdit && (
        <Modal
          isOpen={cantripModal.isOpen}
          onClose={cantripModal.close}
          title={`Edit ${spellSystemInfo?.spellType || 'Cantrips'}`}
          size="lg"
        >
          <CantripSelector
            character={character}
            onCantripChange={(cantrips) =>
              onCharacterChange!({
                ...character,
                cantrips,
              })
            }
            mode="edit"
            title="Known Cantrips"
          />

          <div className="modal__footer">
            <Button size="md" variant="primary" onPress={cantripModal.close}>
              Done
            </Button>
          </div>
        </Modal>
      )}

      {/* Magic-User Add Spell Modal */}
      {canEdit && isMagicUser && (
        <MUAddSpellModal isOpen={addSpellModal.isOpen} onClose={addSpellModal.close} character={character} onSpellsAdd={handleSpellsAdd} />
      )}

      {/* Custom Spell Modal */}
      {canEdit && <CustomSpellModal isOpen={customSpellModal.isOpen} onClose={customSpellModal.close} onSpellAdd={handleCustomSpellAdd} />}
    </SectionWrapper>
  );
}
