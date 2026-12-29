import { Check, Counter, Field, Select } from '@dice-jar/browser';
import { Action, Items, Row, type SectionProps } from '@dice-jar/app';
import {
  computeTotalLoad,
  getShieldWeight,
  loadBand,
  MAIN_ITEMS,
  PROSPERITY_NOTES,
  SMALL_ITEMS,
  UNDEFINED_MAIN_COUNT,
  UNDEFINED_SMALL_COUNT,
} from '@/lib/inventoryData';
import { useArcanaWeights } from '@/lib/useArcanaWeights';
import type { CharacterData } from '@/model';
import { Divider, Icon, List, Text } from '@/ui';
import type { Sheet } from './character';
import { Marked, Name, Said, Weight } from './custom/Rules';
import { useProsperity } from './prosperity';

type Props = SectionProps<Sheet>;
const EMPTY: never[] = [];

/** A line of the book in this section. */
export const Line = ({ children }: { children: string }) => (
  <Text font="serif" color="muted" leading="normal">
    {children}
  </Text>
);
const LOADS = [
  'For a **light load** *(quick & quiet)*, mark up to 3 ◈',
  'For a **normal load**, mark 4–6 ◈',
  'For a **heavy load** *(noisy, slow, hot, quick to tire)*, mark 7–9 ◈',
];
/** `load` is absent while the weights of the arcana load. */
function LoadNow({ load }: { load: number | undefined }) {
  if (load === undefined) return <LoadBadge band="unknown">calculating load…</LoadBadge>;
  const band = loadBand(load);
  return (
    <LoadBadge
      band={band}
    >{`${load} ◈ — ${band === 'overloaded' ? 'overloaded (slow, noisy, risk of injury)' : `${band} load`}`}</LoadBadge>
  );
}
const LoadBadge = ({ band, children }: { band: string; children: string }) => (
  <Text as="span" font="serif" size="xs" weight="semibold" className="load-now" data-load={band} aria-live="polite">
    {children}
  </Text>
);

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

/** What a box of the pack holds. Its diamonds are the box. */
export const Thing = ({ weight, on, children }: { weight: number; on: boolean; children: string }) => (
  <>
    <Weight of={weight} on={on} /> <Marked>{children}</Marked>
  </>
);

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
            <Thing weight={weight} on={!!carried}>{`**${name}** *(arcanum)*`}</Thing>
          </Check>
        )
      );
    });
  return (
    <>
      <Line>{'When you **Outfit**, mark a number of ◊ below, on specific items or Undefined.'}</Line>
      <List variant="bullet" items={LOADS} />
      <LoadNow load={weights ? computeTotalLoad(data, weights.minor, weights.major) : undefined} />
      <Divider />
      <Counter
        className="counter--boxes counter--loads"
        label="Undefined"
        value={data.inventoryUndefined ?? 0}
        max={UNDEFINED_MAIN_COUNT}
        onChange={(n) => up((c) => void (c.data.inventoryUndefined = n))}
      />
      <Line>{'When you **Have What You Need**, move ◈ from here to ◊ below.'}</Line>
      <Divider />
      <Row className="pack">
        {MAIN_ITEMS.map(({ id, label, weight, uses, usesLabel }) => {
          const on = !!data.inventoryChecked?.[id];
          const max = id.startsWith('supplies-') ? 4 + prosperity : uses;
          return (
            <Row key={id}>
              <Check selected={on} onChange={(v) => up((c) => void ((c.data.inventoryChecked ??= {})[id] = v))}>
                <Thing weight={id === 'shield' ? getShieldWeight(data) : weight} on={on}>
                  {label}
                </Thing>
              </Check>
              {on && max !== undefined && (
                <Uses record={record} up={up} id={id} label={`${plain(label)}: ${usesLabel ?? 'uses'}`} max={max} />
              )}
            </Row>
          );
        })}
      </Row>
      <Divider />
      <Row className="pack">
        <Name>Possessions, items, loot</Name>
        {arcana('arcanaMinor', weights?.minor)}
        {arcana('arcanaMajor', weights?.major)}
        <Items label="Possessions, items, loot" items={possessions} name={(x) => `Possession ${possessions.indexOf(x) + 1}`} update={edit}>
          {(x, i) => (
            <Row className="line">
              <Check selected={x.checked} onChange={(checked) => patch(i, { checked })}>
                <Weight of={x.weight} on={x.checked}>
                  Carried
                </Weight>
              </Check>
              <Field label="What it is" placeholder="Item…" value={x.text} onChange={(text) => patch(i, { text })} />
              <Select
                label="Weight"
                value={x.weight === 2 ? '2' : '1'}
                options={[
                  { value: '1', label: '1 load' },
                  { value: '2', label: '2 load' },
                ]}
                onChange={(v) => patch(i, { weight: v === '2' ? 2 : 1 })}
              />
            </Row>
          )}
        </Items>
        <Action className="btn--quiet" onPress={() => edit((items) => [...items, { checked: false, text: '', weight: 1 }])}>
          <Icon name="plus" size="small" /> Add possession
        </Action>
      </Row>
      <Divider />
      <Row className="unnamed">
        <Name>
          Other things <Marked>*(animals, kits, stashed items, etc.)*</Marked>
        </Name>
        <Field
          label="Other things"
          area
          placeholder="Notes…"
          value={data.inventoryOtherThings ?? ''}
          onChange={(v) => up((c) => void (c.data.inventoryOtherThings = v))}
        />
      </Row>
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
      <Line>Fit in a pocket, pouch, or boot.</Line>
      <Line>{'When you **Outfit**, mark □ below equal to 4+Prosperity.'}</Line>
      <Divider />
      <Counter
        className="counter--boxes counter--loads"
        label="Undefined"
        value={data.inventorySmallUndefined ?? 0}
        max={UNDEFINED_SMALL_COUNT}
        onChange={(n) => up((c) => void (c.data.inventorySmallUndefined = n))}
      />
      <Line>{'When you **Have What You Need**, move ◈ from here to items below, or expend supplies to mark an additional □.'}</Line>
      <Divider />
      <Row className="pack pack--small">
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
                  className="counter--copies"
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
            <Row className="line">
              <Check selected={x.checked} onChange={(checked) => patch(i, { checked })}>
                <Weight of={1} on={x.checked}>
                  Carried
                </Weight>
              </Check>
              <Field label="What it is" placeholder="Item…" value={x.text} onChange={(text) => patch(i, { text })} />
            </Row>
          )}
        </Items>
        <Action className="btn--quiet" onPress={() => edit((items) => [...items, { checked: false, text: '' }])}>
          <Icon name="plus" size="small" /> Add small item
        </Action>
      </Row>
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

export function Prosperity() {
  const prosperity = useProsperity();
  return (
    <>
      <Line>Affects uses from Supplies, HP from Recover, and piercing on iron weapons. Set by the GM.</Line>
      <Row className="scale">
        {[-1, 0, 1, 2].map((n) => (
          <Row key={n} className={n === prosperity ? 'scale__step scale__step--now' : 'scale__step'}>
            <Text as="span" font="serif" weight="bold">
              {`${n > 0 ? '+' : ''}${n}`}
              {n === prosperity && <Said> (now)</Said>}
            </Text>
            <Text as="span" font="serif" color="muted" italic>
              {PROSPERITY_NOTES[n] ?? ''}
            </Text>
          </Row>
        ))}
      </Row>
    </>
  );
}
