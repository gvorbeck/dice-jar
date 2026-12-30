import { Check, Counter, Field, Hint, Select } from '@dice-jar/browser';
import { Action, Facts, Items, Row, type SectionProps } from '@dice-jar/app';
import {
  computeTotalLoad,
  getShieldWeight,
  loadBand,
  MAIN_ITEMS,
  PROSPERITY_NOTES,
  SMALL_ITEMS,
  UNDEFINED_MAIN_COUNT,
  UNDEFINED_SMALL_COUNT,
} from '@/character/sections/Inventory/inventoryData';
import { useArcanaWeights } from '@/character/sections/Inventory/useArcanaWeights';
import type { CharacterData } from '@/model';
import type { Sheet } from './character';
import { Book, Marked, Name } from './custom/Rules';
import { useProsperity } from './prosperity';

type Props = SectionProps<Sheet>;
const EMPTY: never[] = [];

const loadText = (load: number) => {
  const band = loadBand(load);
  return `${load} ◈, ${band === 'overloaded' ? 'overloaded (slow, noisy, risk of injury)' : `${band} load`}`;
};

/** The uses of the main and the small items are in one list. Their IDs differ. */
const Uses = ({ record, up, id, label, max }: Pick<Props, 'record' | 'up'> & { id: string; label: string; max: number }) => (
  <Counter
    className="counter--boxes"
    label={label}
    value={record.data.inventoryUses?.[id] ?? 0}
    max={max}
    onChange={(n) => up((c) => void ((c.data.inventoryUses ??= {})[id] = n))}
  />
);
/** `**Extra oil** *(…)*` is "Extra oil". */
const plain = (label: string) => label.replaceAll('*', '').split(/[,(]/)[0]!.trim();

export function Load(props: Props) {
  const { record, up } = props;
  const { data } = record;
  const prosperity = useProsperity();
  const weights = useArcanaWeights(data.arcanaMinor ?? EMPTY, data.arcanaMajor ?? EMPTY);
  const possessions = data.inventoryPossessions ?? [];
  const edit = (change: (items: typeof possessions) => typeof possessions) =>
    up((c) => void (c.data.inventoryPossessions = change(c.data.inventoryPossessions ?? [])));
  const patch = (index: number, next: Partial<(typeof possessions)[number]>) =>
    edit((items) => items.map((x, i) => (i === index ? { ...x, ...next } : x)));
  const arcana = (list: 'arcanaMinor' | 'arcanaMajor', known: Record<string, { name: string; weight?: 1 | 2 | undefined }> = {}) =>
    data[list]?.map(({ id, carried }) => {
      const { name, weight } = known[id] ?? {};
      const handleCarry = (v: boolean) =>
        up((c) => {
          for (const x of c.data[list] ?? []) if (x.id === id) x.carried = v;
        });
      return (
        weight && (
          <Check key={id} selected={!!carried} onChange={handleCarry}>
            <Marked>{`${'◈'.repeat(weight)} **${name}** *(arcanum)*`}</Marked>
          </Check>
        )
      );
    });
  return (
    <>
      <Book>{'When you **Outfit**, mark a number of ◊ below, on specific items or Undefined.'}</Book>
      <Book>{'For a **light load** *(quick & quiet)*, mark up to 3 ◈.'}</Book>
      <Book>{'For a **normal load**, mark 4–6 ◈.'}</Book>
      <Book>{'For a **heavy load** *(noisy, slow, hot, quick to tire)*, mark 7–9 ◈.'}</Book>
      <Facts
        rows={[{ label: 'Load', value: weights ? loadText(computeTotalLoad(data, weights.minor, weights.major)) : 'calculating load…' }]}
      />
      <Counter
        className="counter--boxes"
        label="Undefined"
        value={data.inventoryUndefined ?? 0}
        max={UNDEFINED_MAIN_COUNT}
        onChange={(n) => up((c) => void (c.data.inventoryUndefined = n))}
      />
      <Book>{'When you **Have What You Need**, move ◈ from here to ◊ below.'}</Book>
      {MAIN_ITEMS.map(({ id, label, weight, uses, usesLabel }) => {
        const on = !!data.inventoryChecked?.[id];
        const max = id.startsWith('supplies-') ? 4 + prosperity : uses;
        return (
          <Row key={id}>
            <Check selected={on} onChange={(v) => up((c) => void ((c.data.inventoryChecked ??= {})[id] = v))}>
              <Marked>{`${'◈'.repeat(id === 'shield' ? getShieldWeight(data) : weight)} ${label}`}</Marked>
            </Check>
            {on && max !== undefined && (
              <Uses record={record} up={up} id={id} label={`${plain(label)}: ${usesLabel ?? 'uses'}`} max={max} />
            )}
          </Row>
        );
      })}
      <Name>Possessions, items, loot</Name>
      {arcana('arcanaMinor', weights?.minor)}
      {arcana('arcanaMajor', weights?.major)}
      <Items label="Possessions, items, loot" items={possessions} name={(x) => `Possession ${possessions.indexOf(x) + 1}`} update={edit}>
        {(x, i) => (
          <>
            <Check selected={x.checked} onChange={(checked) => patch(i, { checked })}>
              Carried
            </Check>
            <Field label="What it is" value={x.text} onChange={(text) => patch(i, { text })} />
            <Select
              visible
              label="Weight"
              value={x.weight === 2 ? '2' : '1'}
              options={[
                { value: '1', label: '◈' },
                { value: '2', label: '◈◈' },
              ]}
              onChange={(v) => patch(i, { weight: v === '2' ? 2 : 1 })}
            />
          </>
        )}
      </Items>
      <Action onPress={() => edit((items) => [...items, { checked: false, text: '', weight: 1 }])}>Add possession</Action>
    </>
  );
}

export function SmallItems(props: Props) {
  const { record, up } = props;
  const { data } = record;
  const own = data.inventorySmallCustom ?? [];
  const edit = (change: (items: typeof own) => typeof own) =>
    up((c) => void (c.data.inventorySmallCustom = change(c.data.inventorySmallCustom ?? [])));
  const patch = (index: number, next: Partial<(typeof own)[number]>) =>
    edit((items) => items.map((x, i) => (i === index ? { ...x, ...next } : x)));
  return (
    <>
      <Hint>Fit in a pocket, pouch, or boot.</Hint>
      <Book>{'When you **Outfit**, mark □ below equal to 4+Prosperity.'}</Book>
      <Counter
        className="counter--boxes"
        label="Undefined"
        value={data.inventorySmallUndefined ?? 0}
        max={UNDEFINED_SMALL_COUNT}
        onChange={(n) => up((c) => void (c.data.inventorySmallUndefined = n))}
      />
      <Book>{'When you **Have What You Need**, move ◈ from here to items below, or expend supplies to mark an additional □.'}</Book>
      {SMALL_ITEMS.map(({ id, label, uses }) => {
        const on = !!data.inventorySmallChecked?.[id];
        const handleMark = (v: boolean) => up((c) => markSmall(c.data, id, v));
        return (
          <Row key={id}>
            <Check selected={on} onChange={handleMark}>
              <Marked>{label}</Marked>
            </Check>
            {/* shortcut: uses are for one copy, so an item with uses has no count, upgrade if players carry two skins of whisky. */}
            {on && uses !== undefined && <Uses record={record} up={up} id={id} label={`${plain(label)}: uses`} max={uses} />}
            {on && uses === undefined && (
              <Counter
                label={`${plain(label)}: how many`}
                value={data.inventorySmallCounts?.[id] ?? 1}
                min={1}
                onChange={(n) => up((c) => void ((c.data.inventorySmallCounts ??= {})[id] = n))}
              />
            )}
          </Row>
        );
      })}
      <Items label="Own small items" items={own} name={(x) => `Small item ${own.indexOf(x) + 1}`} update={edit}>
        {(x, i) => (
          <>
            <Check selected={x.checked} onChange={(checked) => patch(i, { checked })}>
              Carried
            </Check>
            <Field label="What it is" value={x.text} onChange={(text) => patch(i, { text })} />
          </>
        )}
      </Items>
      <Action onPress={() => edit((items) => [...items, { checked: false, text: '' }])}>Add small item</Action>
    </>
  );
}

/** An item that goes back in the box starts again: one copy, and no uses spent. */
const markSmall = (data: CharacterData, id: string, on: boolean) => {
  (data.inventorySmallChecked ??= {})[id] = on;
  if (on) return;
  if (data.inventorySmallCounts?.[id]) data.inventorySmallCounts[id] = 1;
  if (data.inventoryUses?.[id]) data.inventoryUses[id] = 0;
};

export const OtherThings = ({ record, up }: Props) => (
  <Field
    label="Animals, kits, stashed items, etc."
    area
    value={record.data.inventoryOtherThings ?? ''}
    onChange={(v) => up((c) => void (c.data.inventoryOtherThings = v))}
  />
);

export function Prosperity() {
  const prosperity = useProsperity();
  return (
    <>
      <Hint>Affects uses from Supplies, HP from Recover, and piercing on iron weapons. Set by the GM.</Hint>
      <Facts
        rows={[-1, 0, 1, 2].map((n) => ({
          label: `${n > 0 ? '+' : ''}${n}${n === prosperity ? ' (now)' : ''}`,
          value: PROSPERITY_NOTES[n] ?? '',
        }))}
      />
    </>
  );
}
