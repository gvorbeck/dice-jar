import { useState, useCallback, memo, useId, useRef } from 'react';
import { changedById } from '@/lib/gameMutations';
import { useLatest } from '@dice-jar/browser';
import { useFirestoreSync } from '@dice-jar/browser';
import { cn } from '@dice-jar/cn';
import { Checkbox, Heading, Input, Text, Icon } from '@/ui';

import { useToast, ConfirmDialog, Button, EmptyState, Tooltip } from '@dice-jar/browser';
import { PlaybookSection } from '@/playbook/PlaybookSection';
import { resolvePlaybookFeatures } from '@/lib/resolvePlaybookFeatures';
import { generateId } from '@/lib/id';
import { useCrewSave } from '../shared/useCrewSave';
import { StatBox, LoyaltyRow, CustomItemsGrid } from '../shared/CrewWidgets';
import type { CharacterData, FollowerData, FollowerGearItem, PlaybookSectionProps } from '@/model';

type Identified = FollowerData & { id: string };

const GEAR_SINGLE_COUNT = 3;
const GEAR_DOUBLE_COUNT = 3;
const MOVES_COUNT = 3;

const emptyGear = (): FollowerGearItem[] => [
  ...Array.from({ length: GEAR_SINGLE_COUNT }, () => ({
    checked: false,
    text: '',
    weight: 1 as const,
  })),
  ...Array.from({ length: GEAR_DOUBLE_COUNT }, () => ({
    checked: false,
    text: '',
    weight: 2 as const,
  })),
];

const normalizeFollower = (raw: Partial<FollowerData> | undefined, id: string): FollowerData => ({
  id,
  name: raw?.name ?? '',
  tags: raw?.tags ?? '',
  hp: raw?.hp ?? '',
  maxHp: raw?.maxHp ?? '',
  armor: raw?.armor ?? '',
  damage: raw?.damage ?? '',
  exceptional: raw?.exceptional ?? false,
  group: raw?.group ?? false,
  instinct: raw?.instinct ?? '',
  moves: Array.from({ length: MOVES_COUNT }, (_, i) => raw?.moves?.[i] ?? ''),
  cost: raw?.cost ?? '',
  loyalty: raw?.loyalty ?? 0,
  gear: Array.from({ length: GEAR_SINGLE_COUNT + GEAR_DOUBLE_COUNT }, (_, i) => raw?.gear?.[i] ?? emptyGear()[i]!),
  notes: raw?.notes ?? '',
});

interface MoveRowProps {
  followerIndex: number;
  moveIndex: number;
  value: string;
  onChange: (fi: number, mi: number, val: string) => void;
  onBlur: () => void;
}

const MoveRow = memo(({ followerIndex, moveIndex, value, onChange, onBlur }: MoveRowProps) => {
  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => onChange(followerIndex, moveIndex, e.target.value),
    [followerIndex, moveIndex, onChange],
  );
  return (
    <Input
      className="w-full"
      type="text"
      value={value}
      placeholder={`Move ${moveIndex + 1}…`}
      aria-label={`Follower ${followerIndex + 1} move ${moveIndex + 1}`}
      onChange={handleChange}
      onBlur={onBlur}
    />
  );
});

interface FollowerCardProps {
  follower: FollowerData;
  index: number;
  onFieldChange: <K extends keyof FollowerData>(fi: number, field: K, val: FollowerData[K]) => void;
  onBlur: () => void;
  onGearCheckedChange: (fi: number, gi: number, checked: boolean) => void;
  onGearTextChange: (fi: number, gi: number, text: string) => void;
  onMoveChange: (fi: number, mi: number, val: string) => void;
  onLoyaltyChange: (fi: number, n: number) => void;
  onRemove: (id: string) => void;
}

const FollowerCard = memo(
  ({
    follower,
    index,
    onFieldChange,
    onBlur,
    onGearCheckedChange,
    onGearTextChange,
    onMoveChange,
    onLoyaltyChange,
    onRemove,
  }: FollowerCardProps) => {
    const headingId = useId();
    const [confirmOpen, setConfirmOpen] = useState(false);

    const handleName = useCallback(
      (e: React.ChangeEvent<HTMLInputElement>) => onFieldChange(index, 'name', e.target.value),
      [index, onFieldChange],
    );
    const handleTags = useCallback(
      (e: React.ChangeEvent<HTMLInputElement>) => onFieldChange(index, 'tags', e.target.value),
      [index, onFieldChange],
    );
    const handleHp = useCallback(
      (e: React.ChangeEvent<HTMLInputElement>) => onFieldChange(index, 'hp', e.target.value),
      [index, onFieldChange],
    );
    const handleMaxHp = useCallback(
      (e: React.ChangeEvent<HTMLInputElement>) => onFieldChange(index, 'maxHp', e.target.value),
      [index, onFieldChange],
    );
    const handleArmor = useCallback(
      (e: React.ChangeEvent<HTMLInputElement>) => onFieldChange(index, 'armor', e.target.value),
      [index, onFieldChange],
    );
    const handleDamage = useCallback(
      (e: React.ChangeEvent<HTMLInputElement>) => onFieldChange(index, 'damage', e.target.value),
      [index, onFieldChange],
    );
    const handleExceptional = useCallback(
      (e: React.ChangeEvent<HTMLInputElement>) => onFieldChange(index, 'exceptional', e.target.checked),
      [index, onFieldChange],
    );
    const handleGroup = useCallback(
      (e: React.ChangeEvent<HTMLInputElement>) => onFieldChange(index, 'group', e.target.checked),
      [index, onFieldChange],
    );
    const handleInstinct = useCallback(
      (e: React.ChangeEvent<HTMLInputElement>) => onFieldChange(index, 'instinct', e.target.value),
      [index, onFieldChange],
    );
    const handleCost = useCallback(
      (e: React.ChangeEvent<HTMLInputElement>) => onFieldChange(index, 'cost', e.target.value),
      [index, onFieldChange],
    );
    const handleNotes = useCallback(
      (e: React.ChangeEvent<HTMLInputElement>) => onFieldChange(index, 'notes', e.target.value),
      [index, onFieldChange],
    );
    const handleLoyalty = useCallback((n: number) => onLoyaltyChange(index, n), [index, onLoyaltyChange]);
    const handleGearChecked = useCallback(
      (flatIndex: number, checked: boolean) => onGearCheckedChange(index, flatIndex, checked),
      [index, onGearCheckedChange],
    );
    const handleGearText = useCallback(
      (flatIndex: number, text: string) => onGearTextChange(index, flatIndex, text),
      [index, onGearTextChange],
    );
    const handleWheel = useCallback((e: React.WheelEvent<HTMLInputElement>) => e.currentTarget.blur(), []);

    const handleRequestRemove = useCallback(() => setConfirmOpen(true), []);
    const handleCancelRemove = useCallback(() => setConfirmOpen(false), []);
    const handleConfirmRemove = useCallback(() => onRemove(follower.id), [follower.id, onRemove]);

    const singleGear = follower.gear?.slice(0, GEAR_SINGLE_COUNT) ?? [];
    const doubleGear = follower.gear?.slice(GEAR_SINGLE_COUNT) ?? [];

    const followerLabel = follower.name || `Follower ${index + 1}`;
    const loyaltyLabelCx = cn('followers-insert-field-label', 'nowrap');

    return (
      <section className="followers-insert-card" aria-labelledby={headingId}>
        <Heading as="h3" id={headingId} className="followers-insert-sr-only sr-only">
          {followerLabel}
        </Heading>
        <div className="flex start gap-2">
          <div className="followers-insert-name-tag-row">
            <Input
              className="followers-insert-name-input"
              type="text"
              value={follower.name ?? ''}
              placeholder="Name"
              aria-label={`Follower ${index + 1} name`}
              onChange={handleName}
              onBlur={onBlur}
            />
            <Input
              className="followers-insert-tag-input"
              type="text"
              value={follower.tags ?? ''}
              placeholder="Tags"
              aria-label={`Follower ${index + 1} tags`}
              onChange={handleTags}
              onBlur={onBlur}
            />
          </div>
          <Tooltip content="Remove follower" side="left">
            <Button
              size="md"
              variant="ghost"

              icon={<Icon name="close" size="small" />}
              onPress={handleRequestRemove}
              aria-label={`Remove ${followerLabel}`}
            />
          </Tooltip>
        </div>

        <ConfirmDialog
          open={confirmOpen}
          title="Remove follower?"
          confirm="Remove follower"
          onConfirm={handleConfirmRemove}
          onClose={handleCancelRemove}
        >
          <strong>{followerLabel}</strong> will be permanently removed. All follower data will be lost and cannot be recovered.
        </ConfirmDialog>

        <div className="followers-insert-flags">
          <Checkbox
            checked={follower.exceptional ?? false}
            onChange={handleExceptional}
            label={
              <Text as="span" color="muted" font="serif" italic>
                exceptional
              </Text>
            }
          />
          <Checkbox
            checked={follower.group ?? false}
            onChange={handleGroup}
            label={
              <Text as="span" color="muted" font="serif" italic>
                group
              </Text>
            }
          />
        </div>

        <div className="followers-insert-stats-row">
          <StatBox
            compact
            ariaLabel={`Follower ${index + 1} current HP`}
            value={follower.hp ?? ''}
            inputType="number"
            inputProps={{ min: 0 }}
            onChange={handleHp}
            onBlur={onBlur}
            onWheel={handleWheel}
            label={
              <Text as="span" size="xs" color="muted">
                HP
              </Text>
            }
          >
            <Text as="span" className="followers-insert-stat-max-row">
              <Text as="span" size="xs" color="muted" italic className="followers-insert-stat-note">
                Max
              </Text>
              <Input
                className="followers-insert-max-hp-input field-focus-visible"
                type="number"
                value={follower.maxHp ?? ''}
                min={0}
                aria-label={`Follower ${index + 1} max HP`}
                onChange={handleMaxHp}
                onBlur={onBlur}
                onWheel={handleWheel}
              />
            </Text>
          </StatBox>
          <StatBox
            compact
            ariaLabel={`Follower ${index + 1} armor`}
            value={follower.armor ?? ''}
            inputType="text"
            onChange={handleArmor}
            onBlur={onBlur}
            label={
              <Text as="span" size="xs" color="muted">
                Armor
              </Text>
            }
          />
          <StatBox
            compact
            ariaLabel={`Follower ${index + 1} damage`}
            value={follower.damage ?? ''}
            inputType="text"
            onChange={handleDamage}
            onBlur={onBlur}
            label={
              <Text as="span" size="xs" color="muted">
                Damage
              </Text>
            }
          />
        </div>

        <div className="followers-insert-field-row">
          <Text as="span" size="xs" color="muted" className="followers-insert-field-label">
            Instinct
          </Text>
          <Input
            className="followers-insert-field-input"
            type="text"
            value={follower.instinct ?? ''}
            placeholder="What trouble do they cause…"
            aria-label={`Follower ${index + 1} instinct`}
            onChange={handleInstinct}
            onBlur={onBlur}
          />
        </div>

        <div className="col gap-2">
          <Text as="span" size="xs" color="muted" className="followers-insert-field-label">
            Moves
          </Text>
          <div className="followers-insert-moves-list">
            {(follower.moves ?? []).map((mv, mi) => (
              <MoveRow
                key={`move-${follower.id}-${mi}`}
                followerIndex={index}
                moveIndex={mi}
                value={mv}
                onChange={onMoveChange}
                onBlur={onBlur}
              />
            ))}
          </div>
        </div>

        <div className="followers-insert-cost-loyalty-row">
          <div className="followers-insert-field-row">
            <Text as="span" size="xs" color="muted" className="followers-insert-field-label">
              Cost
            </Text>
            <Input
              className="followers-insert-field-input"
              type="text"
              value={follower.cost ?? ''}
              placeholder="What keeps them following…"
              aria-label={`Follower ${index + 1} cost`}
              onChange={handleCost}
              onBlur={onBlur}
            />
          </div>
          <LoyaltyRow
            value={follower.loyalty ?? 0}
            onChange={handleLoyalty}
            label={
              <Text as="span" size="xs" color="muted" className={loyaltyLabelCx}>
                Loyalty
              </Text>
            }
          />
        </div>

        <div className="col gap-2">
          <Text as="span" size="xs" color="muted" className="followers-insert-field-label">
            Gear
          </Text>
          <CustomItemsGrid
            singleItems={singleGear}
            doubleItems={doubleGear}
            doubleOffset={GEAR_SINGLE_COUNT}
            onCheckedChange={handleGearChecked}
            onTextChange={handleGearText}
            onBlur={onBlur}
            ariaPrefix={`Follower ${index + 1}`}
          />
        </div>

        <div className="followers-insert-field-row">
          <Text as="span" size="xs" color="muted" className="followers-insert-field-label">
            Notes
          </Text>
          <Input
            className="followers-insert-field-input"
            type="text"
            value={follower.notes ?? ''}
            placeholder="Notes…"
            aria-label={`Follower ${index + 1} notes`}
            onChange={handleNotes}
            onBlur={onBlur}
          />
        </div>
      </section>
    );
  },
);

type FollowersInsertProps = PlaybookSectionProps;

export const FollowersInsert = ({ data, onSave }: FollowersInsertProps) => {
  const { addToast } = useToast();
  const features = resolvePlaybookFeatures(data);

  const [followers, setFollowers] = useState<FollowerData[]>(() =>
    (features.followers ?? []).map((f) => normalizeFollower(f, f.id ?? generateId())),
  );

  const followersRef = useLatest(followers);

  // The list this tab last read or sent. A save carries only what differs from it, so another device's edits stay.
  // A follower stored with no id is left out, so that every save carries it.
  // shortcut: two devices that edit such a list at once can double it, upgrade: give stored followers ids if that shows up.
  const baseRef = useRef(followers.filter((_, i) => features.followers?.[i]?.id));
  const saveChanges = useCallback(
    async (patch: Partial<CharacterData>) => {
      const next = patch.playbookFeatures?.followers;
      if (!next) return onSave(patch);
      const base = baseRef.current;
      const kept = new Set(next.map((f) => f.id));
      const removed = base.flatMap((f) => (kept.has(f.id!) ? [] : [f.id!]));
      baseRef.current = next;
      try {
        await onSave({
          ...patch,
          playbookFeatures: { ...patch.playbookFeatures, followers: changedById(base as Identified[], next as Identified[]) },
          removedFollowerIds: removed,
        });
      } catch (error) {
        baseRef.current = base;
        throw error;
      }
    },
    [onSave],
  );

  const { saveDebounced, saveImmediate, flushDebounce, pendingRef } = useCrewSave(data, saveChanges);

  // Mirrors the remote Firestore snapshot into optimistic local state, deferring
  // the echo while a save is in flight. See useFirestoreSync for the guard.
  useFirestoreSync(
    features.followers,
    (v) => {
      if (v !== undefined) {
        const read = v.map((fl) => normalizeFollower(fl, fl.id ?? generateId()));
        baseRef.current = read.filter((_, i) => v[i]!.id);
        setFollowers(read);
      }
    },
    pendingRef,
  );

  const saveFollowers = useCallback(
    (next: FollowerData[], prev?: FollowerData[]) => {
      saveImmediate({ followers: next }).catch(() => {
        if (prev) setFollowers(prev);
        addToast('Failed to save.', 'error');
      });
    },
    [saveImmediate, addToast],
  );

  const saveFollowersDebounced = useCallback(
    (next: FollowerData[]) => {
      saveDebounced({ followers: next }, () => addToast('Failed to save.', 'error'));
    },
    [saveDebounced, addToast],
  );

  const flushFollowers = useCallback(() => {
    flushDebounce({ followers: followersRef.current }).catch(() => addToast('Failed to save.', 'error'));
  }, [flushDebounce, addToast, followersRef]);

  const handleAdd = useCallback(() => {
    const prev = followersRef.current;
    const next = [...prev, normalizeFollower(undefined, generateId())];
    setFollowers(next);
    saveFollowers(next, prev);
  }, [saveFollowers, followersRef]);

  const handleRemove = useCallback(
    (id: string) => {
      const prev = followersRef.current;
      const next = prev.filter((f) => f.id !== id);
      setFollowers(next);
      saveFollowers(next, prev);
    },
    [saveFollowers, followersRef],
  );

  const handleFieldChange = useCallback(
    <K extends keyof FollowerData>(fi: number, field: K, val: FollowerData[K]) => {
      const prev = followersRef.current;
      const next = prev.map((f, i) => (i === fi ? { ...f, [field]: val } : f));
      setFollowers(next);
      if (field === 'exceptional' || field === 'group' || field === 'loyalty') {
        saveFollowers(next, prev);
      } else {
        saveFollowersDebounced(next);
      }
    },
    [saveFollowers, saveFollowersDebounced, followersRef],
  );

  const handleGearCheckedChange = useCallback(
    (fi: number, gi: number, checked: boolean) => {
      const prev = followersRef.current;
      const next = prev.map((f, i) => {
        if (i !== fi) return f;
        const gear = [...(f.gear ?? emptyGear())];
        gear[gi] = { ...gear[gi]!, checked };
        return { ...f, gear };
      });
      setFollowers(next);
      saveFollowers(next, prev);
    },
    [saveFollowers, followersRef],
  );

  const handleGearTextChange = useCallback(
    (fi: number, gi: number, text: string) => {
      const prev = followersRef.current;
      const next = prev.map((f, i) => {
        if (i !== fi) return f;
        const gear = [...(f.gear ?? emptyGear())];
        gear[gi] = { ...gear[gi]!, text };
        return { ...f, gear };
      });
      setFollowers(next);
      saveFollowersDebounced(next);
    },
    [saveFollowersDebounced, followersRef],
  );

  const handleMoveChange = useCallback(
    (fi: number, mi: number, val: string) => {
      const prev = followersRef.current;
      const next = prev.map((f, i) => {
        if (i !== fi) return f;
        const moves = [...(f.moves ?? Array(MOVES_COUNT).fill(''))];
        moves[mi] = val;
        return { ...f, moves };
      });
      setFollowers(next);
      saveFollowersDebounced(next);
    },
    [saveFollowersDebounced, followersRef],
  );

  const handleLoyaltyChange = useCallback(
    (fi: number, n: number) => {
      const prev = followersRef.current;
      const next = prev.map((f, i) => (i === fi ? { ...f, loyalty: n } : f));
      setFollowers(next);
      saveFollowers(next, prev);
    },
    [saveFollowers, followersRef],
  );

  return (
    <div className="col gap-6">
      <PlaybookSection title="Followers">
        {followers.length === 0 && (
          <EmptyState className="followers-insert-empty">
            <Text size="xs" font="serif" color="muted" italic>
              No followers yet. Add one below.
            </Text>
          </EmptyState>
        )}
        {followers.map((follower, index) => (
          <FollowerCard
            key={follower.id}
            follower={follower}
            index={index}
            onFieldChange={handleFieldChange}
            onBlur={flushFollowers}
            onGearCheckedChange={handleGearCheckedChange}
            onGearTextChange={handleGearTextChange}
            onMoveChange={handleMoveChange}
            onLoyaltyChange={handleLoyaltyChange}
            onRemove={handleRemove}
          />
        ))}
        <Button size="md" variant="secondary" onPress={handleAdd}>
          Add Follower
        </Button>
      </PlaybookSection>
    </div>
  );
};
