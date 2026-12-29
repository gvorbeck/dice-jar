import { clamp } from '@dice-jar/clamp';
import { Button } from '@dice-jar/browser';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Text, Icon } from '@/ui';
import type { RollBand, RollStat } from '@/model';
import { netMode, type RollMode } from '@dice-jar/dice';
import { bandFor, remodeRoll, rollAction, type RollResult } from '@/lib/rollDice';
import { generateId } from '@/lib/id';
import { BURN_BRIGHTLY_COST } from '@/lib/burnBrightly';
import { useCharacterRollOptional } from './CharacterRollContext';

// The subset of a completed roll a parent needs to log. Kept structural so Move doesn't depend on the
// session type; Moves.tsx maps it onto a LoggedRoll.
export interface RollReport {
  // Identity of the roll itself, stable across advantage/disadvantage changes: switching mode alters a
  // roll rather than making a new one, so the log entry is updated in place instead of duplicated.
  rollId: string;
  stat: RollStat;
  // The non-stat resource this rolled against, when there was one — the log has no other way to say
  // what the modifier stood for.
  resource?: string | undefined;
  dice: number[];
  dropped: number | null;
  mod: number;
  total: number;
  mode: RollMode;
  band: string | null;
  burned?: boolean;
}

// A resolved stat option for a multi-stat move (Defy Danger, Interfere, Heavy Death's Door).
export interface StatOption {
  stat: RollStat;
  mod: number;
  debilityDisadvantage: boolean;
  resource?: string | undefined;
}

interface RollAffordanceProps {
  stat: RollStat;
  bands: RollBand[];
  mod: number;
  // A marked debility on this stat's group pre-selects Disadvantage (still user-overridable).
  debilityDisadvantage: boolean;
  // Set when the move rolls against something the sheet can't read (+Favor, +Fortunes, +STAT, …). The
  // roll starts at 0 and the player dials the value in on the adjustment stepper.
  resource?: string | undefined;
  // Multi-stat moves: one entry per rollable stat. When present (length > 1), the trigger area renders
  // a row of per-stat buttons instead of a single trigger.
  statOptions?: StatOption[];
  onRoll?: (report: RollReport) => void;
}

// How long the dice "tumble" before settling on their rolled faces.
const TUMBLE_MS = 550;

// Bounds on the hand-dialed adjustment. Wide enough for any modifier the book asks for, tight enough
// that the value stays one glyph plus a sign.
const ADJUST_MIN = -9;
const ADJUST_MAX = 9;

const MODES: { value: RollMode; label: string; title: string }[] = [
  { value: 'adv', label: 'Adv', title: 'Advantage — 3 dice, drop the lowest' },
  { value: 'normal', label: '—', title: 'Normal — 2 dice' },
  { value: 'dis', label: 'Dis', title: 'Disadvantage — 3 dice, drop the highest' },
];

// The trigger button's visible label: the stat it rolls (`+WIS`) or the resource it rolls against
// (`+Favor`). A bare 2d6 (`roll +nothing`) gets no label at all — a "+0" there would sit right beside the
// stepper's own "+0" and read as a duplicate.
const rollLabel = (stat: RollStat, resource: string | undefined): string => {
  if (resource) return `+${resource}`;
  return stat === 'nothing' ? '' : `+${stat}`;
};

const signed = (n: number): string => (n >= 0 ? `+${n}` : `${n}`);

export const RollAffordance = ({
  stat: initialStat,
  bands,
  mod: initialMod,
  debilityDisadvantage: initialDebilityDis,
  resource: initialResource,
  statOptions,
  onRoll,
}: RollAffordanceProps) => {
  const isMultiStat = statOptions !== undefined && statOptions.length > 1;

  // Multi-stat: the selected stat is internal state (changed by clicking a stat button).
  // Single-stat: the stat is always the prop value — no internal override.
  const [selectedStat, setSelectedStat] = useState<StatOption | null>(null);
  const activeStat = isMultiStat && selectedStat ? selectedStat.stat : initialStat;
  const activeMod = isMultiStat && selectedStat ? selectedStat.mod : initialMod;
  const activeResource = isMultiStat && selectedStat ? selectedStat.resource : initialResource;

  const [open, setOpen] = useState(false);
  // What the player has from moves, gear or the GM. A marked debility on the rolled stat adds disadvantage on top; netMode combines them.
  const [chosen, setChosen] = useState<RollMode>('normal');
  const activeDebility = isMultiStat && selectedStat ? selectedStat.debilityDisadvantage : initialDebilityDis;
  const mode = netMode(chosen, activeDebility ? 'dis' : 'normal');
  const [result, setResult] = useState<RollResult | null>(null);
  const [tumbling, setTumbling] = useState(false);
  const [adjust, setAdjust] = useState(0);
  const [burned, setBurned] = useState(false);
  // The ref is the source of truth for logging and for the once-per-roll guard: state would still be stale in a
  // second click, or in the report() that doRoll runs in the same handler that clears it.
  const burnedRef = useRef(false);
  const [paying, setPaying] = useState(false);
  const resultRef = useRef<RollResult | null>(null);
  const burn = useCharacterRollOptional()?.burn;
  const tumbleTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const rollId = useRef('');
  const spare = useRef<number | null>(null);

  useEffect(() => () => clearTimeout(tumbleTimer.current), []);
  useEffect(() => {
    resultRef.current = result;
  }, [result]);

  const report = useCallback(
    (next: RollResult, stat: RollStat, resource: string | undefined) => {
      onRoll?.({
        rollId: rollId.current,
        stat,
        resource,
        dice: next.dice,
        dropped: next.dropped,
        mod: next.mod,
        total: next.total,
        mode: next.mode,
        band: bandFor(next.total, bands)?.label ?? null,
        ...(burnedRef.current ? { burned: true } : {}),
      });
    },
    [bands, onRoll],
  );

  const doRoll = useCallback(
    (rollMode: RollMode, mod: number, stat: RollStat, resource: string | undefined) => {
      const next = rollAction(mod + adjust, rollMode);
      rollId.current = generateId();
      burnedRef.current = false;
      setBurned(false);
      spare.current = null;
      setResult(next);
      setTumbling(true);
      clearTimeout(tumbleTimer.current);
      tumbleTimer.current = setTimeout(() => setTumbling(false), TUMBLE_MS);
      report(next, stat, resource);
    },
    [adjust, report],
  );

  // Single-stat: first tap opens and rolls; subsequent taps re-roll.
  const handleButton = useCallback(() => {
    if (!open) setOpen(true);
    doRoll(mode, activeMod, activeStat, activeResource);
  }, [open, mode, doRoll, activeMod, activeStat, activeResource]);

  // Multi-stat: clicking a stat button selects it and rolls.
  const handleStatClick = useCallback(
    (option: StatOption) => {
      setSelectedStat(option);
      const newMode = netMode(option.debilityDisadvantage ? 'dis' : 'normal');
      setChosen('normal');
      setResult(null);
      spare.current = null;
      if (!open) setOpen(true);
      doRoll(newMode, option.mod, option.stat, option.resource);
    },
    [open, doRoll],
  );

  const handleMode = useCallback(
    (next: RollMode) => {
      if (next === chosen) return;
      setChosen(next);
      const nextMode = netMode(next, activeDebility ? 'dis' : 'normal');
      if (!result || nextMode === result.mode) return;
      const remoded = remodeRoll(result, nextMode, spare.current);
      spare.current = remoded.dice[2] ?? result.dice[2] ?? spare.current;
      setResult(remoded);
      report(remoded, activeStat, activeResource);
    },
    [chosen, activeDebility, result, report, activeStat, activeResource],
  );

  // Burn Brightly (Book 1, p. 231): spend 2 XP after the roll for +1, once per roll. The +1 goes into the roll's
  // mod, so a later switch of advantage/disadvantage keeps it, and the log entry is updated in place.
  const handleBurn = useCallback(async () => {
    if (!result || burnedRef.current || !burn) return;
    burnedRef.current = true;
    setPaying(true);
    try {
      await burn.onBurn(); // the XP is paid first; a failed payment (save error, or the XP is gone) earns no bonus
    } catch {
      burnedRef.current = false;
      setPaying(false);
      return;
    }
    setPaying(false);
    const current = resultRef.current ?? result;
    const next = { ...current, mod: current.mod + 1, total: current.total + 1 };
    setBurned(true);
    setResult(next);
    report(next, activeStat, activeResource);
  }, [result, burn, report, activeStat, activeResource]);

  const handleAdjust = useCallback((delta: number) => setAdjust((a) => clamp(a + delta, ADJUST_MIN, ADJUST_MAX)), []);

  const hitBand = result && !tumbling ? bandFor(result.total, bands) : null;
  const label = rollLabel(activeStat, activeResource);
  const atMin = adjust <= ADJUST_MIN;
  const atMax = adjust >= ADJUST_MAX;

  const modText = (rolled: RollResult): string => {
    const rolledAdjust = rolled.mod - activeMod;
    if (activeResource) return `${signed(rolled.mod)} ${activeResource}`;
    if (activeStat === 'nothing') return signed(rolled.mod);
    return `${signed(activeMod)} ${activeStat}${rolledAdjust === 0 ? '' : ` ${signed(rolledAdjust)}`}`;
  };

  return (
    <div className="roll-affordance">
      <div className="roll-affordance__controls">
        {isMultiStat ? (
          <div className="flex wrap gap-1" role="group" aria-label="Choose a stat to roll">
            {statOptions.map((option) => {
              const optLabel = rollLabel(option.stat, option.resource);
              const isActive = open && option.stat === activeStat && option.resource === activeResource;
              return (
                <Button
                  key={`${option.stat}-${option.resource ?? ''}`}
                  variant="ghost"
                  size="sm"
                  icon={<Icon name="dice" size="small" />}
                  className="roll-affordance__trigger"
                  data-active={isActive || undefined}
                  onPress={() => handleStatClick(option)}
                  disabled={paying}
                  aria-label={`Roll ${optLabel}`.trim()}
                  aria-pressed={isActive}
                >
                  {optLabel && (
                    <Text as="span" size="xs" font="sans" weight="semibold">
                      {optLabel}
                    </Text>
                  )}
                </Button>
              );
            })}
          </div>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            icon={<Icon name="dice" size="small" />}
            className="roll-affordance__trigger"
            data-open={open || undefined}
            onPress={handleButton}
            disabled={paying}
            aria-label={open ? 'Re-roll' : `Roll ${label}`.trim()}
            title={open ? 'Re-roll' : undefined}
          >
            {label && (
              <Text as="span" size="xs" font="sans" weight="semibold">
                {label}
              </Text>
            )}
          </Button>
        )}

        <div className="roll-affordance__mode-toggle" role="group" aria-label="Advantage / disadvantage">
          {MODES.map((m) => (
            <button
              key={m.value}
              type="button"
              className="roll-affordance__mode-button field-focus-visible"
              data-active={chosen === m.value || undefined}
              aria-pressed={chosen === m.value}
              aria-label={m.value === 'normal' ? m.title : undefined}
              title={m.title}
              onClick={() => handleMode(m.value)}
              disabled={paying}
            >
              {m.label}
            </button>
          ))}
        </div>

        {activeDebility && (
          <Text as="span" size="xs" color="muted" className="roll-affordance__mode-note">
            {chosen === 'adv'
              ? 'Advantage cancels your debility.'
              : chosen === 'dis'
                ? 'Disadvantage doesn’t stack with your debility.'
                : 'Debility: disadvantage.'}
          </Text>
        )}

        <div className="roll-affordance__adjust" role="group" aria-label="Roll modifier">
          <Button
            variant="ghost"
            size="sm"
            icon={<Icon name="minus" size="small" />}
            onPress={() => handleAdjust(-1)}
            aria-disabled={atMin}
            aria-label="Subtract 1 from the roll"
          />
          <span className="roll-affordance__adjust-value" aria-live="polite" aria-atomic="true">
            {signed(adjust)}
          </span>
          <Button
            variant="ghost"
            size="sm"
            icon={<Icon name="plus" size="small" />}
            onPress={() => handleAdjust(1)}
            aria-disabled={atMax}
            aria-label="Add 1 to the roll"
          />
        </div>
      </div>

      {open && result && (
        <div className="roll-affordance__result" role="status" aria-live="polite">
          <div className="roll-affordance__dice-row">
            {result.dice.map((face, i) => (
              <span
                key={`die-${i}-${face}`}
                className="roll-affordance__die"
                data-tumbling={tumbling || undefined}
                data-dropped={(!tumbling && result.dropped === i) || undefined}
              >
                {face}
              </span>
            ))}
            <Text as="span" size="xs" color="muted" className="roll-affordance__mod-text">
              {modText(result)}
            </Text>
            <span className="roll-affordance__total" data-settled={!tumbling || undefined}>
              = {result.total}
            </span>
          </div>
          {burn?.available && !burned && !tumbling && (
            <Button variant="ghost" size="sm" onPress={handleBurn} disabled={paying}>
              Burn Brightly (−{BURN_BRIGHTLY_COST} XP, +1)
            </Button>
          )}
          {hitBand && (
            <Text as="span" size="xs" weight="semibold" color="accent" className="roll-affordance__band">
              ▸ {hitBand.label}
            </Text>
          )}
        </div>
      )}
    </div>
  );
};
