import { useState, useCallback, useMemo } from 'react';
import { Modal } from '@/components/modals';
import { Field, Select } from '@dice-jar/browser';
import { NumberInput } from '@/components/ui/core/primitives';
import { Typography, Card } from '@/components/ui/core/display';
import { Icon, List, GridListItem, type IconName } from '@/components/ui/composite';
import { ErrorBoundary, useCopy } from '@dice-jar/browser';
import { LoadingState } from '@/components/ui/core/feedback';
import { useToast, Button } from '@dice-jar/browser';
import { generateTreasure, formatTreasureResult, getCoinsToDisplay, hasCoins } from '@/utils';
import {
  TREASURE_TYPES,
  DRAGON_AGE_CATEGORIES,
  LAIR_TREASURE_TYPES,
  INDIVIDUAL_TREASURE_TYPES,
  UNGUARDED_TREASURE_LEVELS,
} from '@/constants';
import type { IndividualTreasureType, LairTreasureType, TreasureResult, TreasureType, UnguardedTreasureLevel } from '@/types';
import '../GameButtons.css';
import './TreasureGeneratorModal.css';

interface TreasureGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

// Constants moved to @/constants/treasureTypes

export default function TreasureGeneratorModal({ isOpen, onClose }: TreasureGeneratorModalProps) {
  const [treasureType, setTreasureType] = useState<TreasureType>('lair');
  const [lairType, setLairType] = useState<LairTreasureType>('A');
  const [individualType, setIndividualType] = useState<IndividualTreasureType>('P');
  const [unguardedLevel, setUnguardedLevel] = useState<UnguardedTreasureLevel>(1);
  const [dragonAge, setDragonAge] = useState(4);
  const [dragonHitDice, setDragonHitDice] = useState<number | undefined>(8);
  const [generatedTreasure, setGeneratedTreasure] = useState<TreasureResult | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { addToast } = useToast();

  const [, copy] = useCopy();

  // Memoize treasure configuration for performance
  const treasureConfig = useMemo(
    () => ({
      type: treasureType,
      subtype: treasureType === 'lair' ? lairType : treasureType === 'individual' ? individualType : unguardedLevel,
    }),
    [treasureType, lairType, individualType, unguardedLevel],
  );

  const handleGenerate = useCallback(async () => {
    setIsGenerating(true);
    setError(null); // Clear previous errors

    try {
      const dragon =
        treasureConfig.subtype === 'H' && treasureConfig.type === 'lair' ? { age: dragonAge, hitDice: dragonHitDice ?? 1 } : undefined;
      const treasure = generateTreasure(treasureConfig.type, treasureConfig.subtype, dragon);
      setGeneratedTreasure(treasure);

      // Provide success feedback
      addToast('Treasure generated successfully!', 'success');
    } catch (error) {
      console.error('Error generating treasure:', error);
      const errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred while generating treasure';
      setError(errorMessage);

      addToast('Failed to generate treasure. Please try again.', 'error');
    } finally {
      setIsGenerating(false);
    }
  }, [treasureConfig, dragonAge, dragonHitDice, addToast]);

  const handleCopy = useCallback(async () => {
    if (!generatedTreasure) return;
    if (await copy(formatTreasureResult(generatedTreasure))) addToast('Treasure copied to clipboard!', 'success');
    else addToast('Failed to copy treasure to clipboard. Please select and copy manually.', 'error');
  }, [generatedTreasure, copy, addToast]);

  const handleReset = useCallback(() => {
    setGeneratedTreasure(null);
  }, []);

  const handleClose = useCallback(() => {
    setGeneratedTreasure(null);
    setError(null);
    onClose();
  }, [onClose]);

  // Memoize coins to display for performance
  const coinsToDisplay = useMemo(() => (generatedTreasure ? getCoinsToDisplay(generatedTreasure) : []), [generatedTreasure]);

  const shouldShowCoins = useMemo(() => (generatedTreasure ? hasCoins(generatedTreasure) : false), [generatedTreasure]);

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Treasure Generator" size="lg">
      <div className="treasure">
        {/* Treasure Type Selection */}
        <div className="treasure__types">
          <Typography variant="h3" weight="semibold">
            Select Treasure Type
          </Typography>

          <div className="treasure__kinds" role="radiogroup" aria-label="Treasure type selection">
            {TREASURE_TYPES.map((type) => (
              <Button
                key={type.value}
                variant={treasureType === type.value ? 'primary' : 'secondary'}
                size="md"
                onPress={() => setTreasureType(type.value as TreasureType)}
                icon={<Icon name={type.icon as IconName} size="sm" />}
                role="radio"
                aria-checked={treasureType === type.value}
                aria-label={`Select ${type.label}`}
              >
                <span>{type.label}</span>
              </Button>
            ))}
          </div>
        </div>

        {/* Subtype Selection */}
        <div className="treasure__subtype">
          <Typography variant="body" weight="medium" color="primary">
            {treasureType === 'lair' && 'Select Lair Type'}
            {treasureType === 'individual' && 'Select Individual Type'}
            {treasureType === 'unguarded' && 'Select Treasure Level'}
          </Typography>

          {treasureType === 'lair' && (
            <Select
              visible
              label="Lair Type"
              value={lairType}
              onChange={(value) => setLairType(value as LairTreasureType)}
              options={LAIR_TREASURE_TYPES.map((t) => ({
                value: t.value,
                label: t.label,
              }))}
              placeholder="Choose a lair type..."
            />
          )}

          {treasureType === 'lair' && lairType === 'H' && (
            <>
              <Select
                visible
                label="Dragon age category"
                value={dragonAge.toString()}
                onChange={(value) => setDragonAge(parseInt(value))}
                options={DRAGON_AGE_CATEGORIES.map((c) => ({ value: c.value.toString(), label: c.label }))}
              />
              <Field label="Dragon hit dice">
                <NumberInput
                  {...(dragonHitDice !== undefined && { value: dragonHitDice })}
                  onChange={setDragonHitDice}
                  minValue={1}
                  step={1}
                />
              </Field>
            </>
          )}

          {treasureType === 'individual' && (
            <Select
              visible
              label="Individual Type"
              value={individualType}
              onChange={(value) => setIndividualType(value as IndividualTreasureType)}
              options={INDIVIDUAL_TREASURE_TYPES.map((t) => ({
                value: t.value,
                label: t.label,
              }))}
              placeholder="Choose an individual type..."
            />
          )}

          {treasureType === 'unguarded' && (
            <Select
              visible
              label="Treasure Level"
              value={unguardedLevel.toString()}
              onChange={(value) => setUnguardedLevel(parseInt(value) as UnguardedTreasureLevel)}
              options={UNGUARDED_TREASURE_LEVELS.map((t) => ({
                value: t.value.toString(),
                label: t.label,
              }))}
              placeholder="Choose a treasure level..."
            />
          )}
        </div>

        {/* Error Display */}
        {error && (
          <div className="treasure__error" id="generation-error">
            <div className="treasure__error-head">
              <Icon name="exclamation-triangle" size="sm" />
              <Typography variant="bodySmall" weight="semibold">
                Error generating treasure
              </Typography>
            </div>
            <Typography variant="bodySmall">{error}</Typography>
          </div>
        )}

        {/* Generate Button */}
        <div className="treasure__center">
          <Button
            variant="primary"
            size="lg"
            onPress={handleGenerate}
            disabled={isGenerating}
            className="generate-button"
            icon={<Icon name="dice" size="md" />}
            data-busy={isGenerating || undefined}
            aria-label="Generate treasure"
            title="Generate treasure"
            aria-describedby={error ? 'generation-error' : undefined}
          />
        </div>

        {/* Loading State */}
        {isGenerating && (
          <div className="treasure__center">
            <LoadingState variant="inline" message="Generating treasure..." />
          </div>
        )}

        {/* Generated Treasure Result */}
        {generatedTreasure && (
          <ErrorBoundary
            fallback={
              <Card className="treasure__fallback">
                <div className="treasure__fallback-body">
                  <Icon name="exclamation-triangle" size="md" />
                  <Typography variant="h6" color="secondary" weight="semibold">
                    Error Displaying Treasure
                  </Typography>
                  <Typography variant="bodySmall">
                    There was a problem displaying the generated treasure. The treasure data may be corrupted.
                  </Typography>
                  <Button variant="secondary" size="sm" onPress={handleReset}>
                    Try Again
                  </Button>
                  <Button variant="primary" size="sm" onPress={handleGenerate}>
                    Generate New
                  </Button>
                </div>
              </Card>
            }
          >
            <Card className="treasure__result">
              <div className="treasure__result-body">
                <div className="treasure__result-head">
                  <Typography variant="h3" weight="bold" color="primary">
                    {generatedTreasure.description}
                  </Typography>
                  <div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onPress={handleCopy}
                      icon={<Icon name="copy" size="sm" />}
                      title="Copy treasure to clipboard"
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      onPress={handleReset}
                      icon={<Icon name="close" size="sm" />}
                      title="Clear treasure result"
                    />
                  </div>
                </div>

                {/* Coins */}
                {shouldShowCoins && (
                  <div className="treasure__section">
                    <Typography variant="body" weight="semibold">
                      Coins:
                    </Typography>
                    <div className="treasure__grid" data-kind="coins" role="list" aria-label="Coin amounts">
                      {coinsToDisplay.map((coin) => (
                        <div key={coin.key} className="treasure__chip" data-coin={coin.key} role="listitem">
                          <Icon name="coin" size="xs" aria-hidden={true} />
                          <span aria-label={`${coin.amount} ${coin.key} pieces`}>
                            {coin.amount} {coin.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Gems & Jewelry */}
                {generatedTreasure.gemsAndJewelry.length > 0 && (
                  <div className="treasure__section">
                    <Typography variant="body" weight="semibold">
                      Gems & Jewelry:
                    </Typography>
                    <div className="treasure__grid" data-wide={generatedTreasure.gemsAndJewelry.length > 6 ? 'gem' : undefined}>
                      {generatedTreasure.gemsAndJewelry.map((item, index) => (
                        <div key={index} className="treasure__chip" data-kind="gem">
                          <Icon name="star" size="xs" />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Magic Items */}
                {generatedTreasure.magicItems.length > 0 && (
                  <div className="treasure__section">
                    <Typography variant="body" weight="semibold">
                      Magic Items:
                    </Typography>
                    <div className="treasure__grid" data-wide={generatedTreasure.magicItems.length > 4 ? 'magic' : undefined}>
                      {generatedTreasure.magicItems.map((item, index) => (
                        <div key={index} className="treasure__chip" data-kind="magic">
                          <Icon name="lightning" size="xs" />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Generation Details */}
                {generatedTreasure.breakdown.length > 0 && (
                  <details className="treasure__details">
                    <summary>Generation Details</summary>
                    <div className="treasure__details-body">
                      <List variant="grid" spacing="tight" size="sm">
                        {generatedTreasure.breakdown.map((detail, index) => (
                          <GridListItem key={index}>{detail}</GridListItem>
                        ))}
                      </List>
                    </div>
                  </details>
                )}
              </div>
            </Card>
          </ErrorBoundary>
        )}
      </div>
    </Modal>
  );
}
