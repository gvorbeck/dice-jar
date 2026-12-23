import { Icon } from '@/components/ui/core/display/Icon';
import { useState, useMemo, useCallback, memo, forwardRef } from 'react';
import { cn } from '@dice-jar/cn';
import { useLatest, useUndoableRemove, Button, EmptyState } from '@dice-jar/browser';
import { useModal } from '@/hooks';
import Card from '@/components/ui/core/display/Card';
import Typography from '@/components/ui/core/display/Typography';

import { TextHeader } from '@/components/ui/composite/TextHeader';
import { MarkdownText } from '@/components/ui/composite/MarkdownText';
import SectionHeader from '@/components/ui/composite/SectionHeader';
import type { Character, Cantrip } from '@/types';
import { getAvailableCantrips, getSpellTypeInfo, getCantripOptions, canUseCantrips } from '@/utils';
import CantripCard from '@/components/domain/spells/CantripCard';
import { CantripModal } from '@/components/modals/LazyModals';
import './CantripSelector.css';

// Discriminated union for better type safety
type CantripSelectorProps =
  | {
      mode: 'creation';
      character: Character;
      onCantripChange: (cantrips: Cantrip[]) => void;
      title?: string;
      description?: string;
      className?: string;
    }
  | {
      mode: 'edit';
      character: Character;
      onCantripChange: (cantrips: Cantrip[]) => void;
      title?: string;
      className?: string;
    };

// Main component
const CantripSelector = forwardRef<HTMLElement, CantripSelectorProps>((props, ref) => {
  const { character, onCantripChange, className } = props;

  // All hooks must be called before any conditional returns
  const { isOpen: showModal, open: openModal, close: closeModal } = useModal();
  const [selectedCantripName, setSelectedCantripName] = useState('');

  const spellTypeInfo = useMemo(() => getSpellTypeInfo(character), [character]);

  const availableCantrips = useMemo(() => getAvailableCantrips(character), [character]);

  const knownCantrips = useMemo(() => character.cantrips || [], [character.cantrips]);

  const cantripOptions = useMemo(() => getCantripOptions(availableCantrips, knownCantrips), [availableCantrips, knownCantrips]);

  // Event handlers
  const handleAddCantrip = useCallback(() => {
    const cantripToAdd = availableCantrips.find((c) => c.name === selectedCantripName);
    if (cantripToAdd) {
      onCantripChange([...knownCantrips, cantripToAdd]);
      setSelectedCantripName('');
      closeModal();
    }
  }, [availableCantrips, selectedCantripName, knownCantrips, onCantripChange, closeModal]);

  // Undo works on the list as it is when pressed, so a cantrip added since is kept.
  const knownRef = useLatest(knownCantrips);
  const onChangeRef = useLatest(onCantripChange);
  const removeWithUndo = useUndoableRemove();

  const handleRemoveCantrip = useCallback(
    (cantripName: string) => {
      const index = knownCantrips.findIndex((c) => c.name === cantripName);
      const item = knownCantrips[index];
      if (!item) return;
      removeWithUndo({ label: cantripName, index, item, update: (change) => onChangeRef.current(change(knownRef.current)) });
    },
    [knownCantrips, removeWithUndo, knownRef, onChangeRef],
  );

  const handleCloseModal = useCallback(() => {
    closeModal();
    setSelectedCantripName('');
  }, [closeModal]);

  // Early return if character can't learn cantrips (after all hooks)
  if (!canUseCantrips(character)) {
    return null;
  }

  // Get props specific to mode
  const getTitle = () => {
    if (props.title) return props.title;
    if (props.mode === 'creation') {
      return `Starting ${spellTypeInfo.capitalized}`;
    }
    return spellTypeInfo.capitalized;
  };

  const getDescription = () => {
    if (props.mode === 'creation' && 'description' in props) {
      return props.description || '';
    }
    return '';
  };

  const title = getTitle();
  const description = getDescription();

  const cx = cn('cantrips', className);

  // Render empty state
  if (knownCantrips.length === 0) {
    const emptyMessage =
      props.mode === 'creation'
        ? `No starting ${spellTypeInfo.type} (${spellTypeInfo.abilityScore} modifier may be negative).`
        : `No ${spellTypeInfo.type} known yet.`;

    return (
      <section className={cx} data-mode={props.mode} ref={ref}>
        {props.mode === 'creation' && (
          <>
            <TextHeader variant="h4" size="md">
              {title}
            </TextHeader>

            {description && (
              <div className="cantrips__about">
                <MarkdownText content={description} variant="caption" />
              </div>
            )}
          </>
        )}

        <div className="cantrips__body">
          <SectionHeader
            level={props.mode === 'creation' ? 5 : 3}
            title={
              <>
                {props.mode === 'creation' ? `Your Starting ${spellTypeInfo.capitalized}` : title}
                {knownCantrips.length > 0 && (
                  <span className="cantrip-count" aria-label={`${knownCantrips.length} ${spellTypeInfo.type} known`}>
                    ({knownCantrips.length})
                  </span>
                )}
              </>
            }
            extra={
              cantripOptions.length > 0 && (
                <Button
                  size="sm"
                  variant="secondary"
                  onPress={openModal}
                  aria-label={`Add or change ${spellTypeInfo.type}`}
                  icon={<Icon name="plus" size="sm" />}
                >
                  {knownCantrips.length > 0 ? 'Change Selection' : `Add ${spellTypeInfo.capitalizedSingular}`}
                </Button>
              )
            }
          />

          <Card variant="standard" size="compact" className="cantrips__empty">
            <EmptyState>
              <Typography variant="body">{emptyMessage}</Typography>
            </EmptyState>
          </Card>

          <CantripModal
            isOpen={showModal}
            onClose={handleCloseModal}
            onAdd={handleAddCantrip}
            availableCantrips={availableCantrips}
            selectedCantripName={selectedCantripName}
            onSelectionChange={setSelectedCantripName}
            spellTypeInfo={spellTypeInfo}
            mode={props.mode}
            cantripOptions={cantripOptions}
          />
        </div>
      </section>
    );
  }

  // Render with cantrips
  return (
    <section className={cx} data-mode={props.mode} ref={ref}>
      {props.mode === 'creation' && (
        <>
          <TextHeader variant="h4" size="md">
            {title}
          </TextHeader>

          {description && (
            <div className="cantrips__about">
              <MarkdownText content={description} variant="caption" />
            </div>
          )}
        </>
      )}

      <div className="cantrips__body">
        <SectionHeader
          level={props.mode === 'creation' ? 5 : 3}
          title={
            <>
              {props.mode === 'creation' ? `Your Starting ${spellTypeInfo.capitalized}` : title}
              {knownCantrips.length > 0 && (
                <span className="cantrip-count" aria-label={`${knownCantrips.length} ${spellTypeInfo.type} known`}>
                  ({knownCantrips.length})
                </span>
              )}
            </>
          }
          extra={
            cantripOptions.length > 0 && (
              <Button
                size="sm"
                variant="secondary"
                onPress={openModal}
                aria-label={`Add or change ${spellTypeInfo.type}`}
                icon={<Icon name="plus" size="sm" />}
              >
                {knownCantrips.length > 0 ? 'Change Selection' : `Add ${spellTypeInfo.capitalizedSingular}`}
              </Button>
            )
          }
        />

        <div className="cantrips__list" role="list" aria-label={`Known ${spellTypeInfo.type}`}>
          {knownCantrips.map((cantrip, cantripIndex) => (
            <div key={`known-${cantrip.name}-${cantripIndex}`} role="listitem">
              <CantripCard
                cantrip={cantrip}
                headingLevel={props.mode === 'creation' ? 'h6' : 'h4'}
                spellTypeInfo={spellTypeInfo}
                onRemove={handleRemoveCantrip}
                showRemove={true}
              />
            </div>
          ))}
        </div>

        <CantripModal
          isOpen={showModal}
          onClose={handleCloseModal}
          onAdd={handleAddCantrip}
          availableCantrips={availableCantrips}
          selectedCantripName={selectedCantripName}
          onSelectionChange={setSelectedCantripName}
          spellTypeInfo={spellTypeInfo}
          mode={props.mode}
          cantripOptions={cantripOptions}
        />
      </div>
    </section>
  );
});

CantripSelector.displayName = 'CantripSelector';

export default memo(CantripSelector);
