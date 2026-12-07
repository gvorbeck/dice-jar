import { useState, useEffect, useRef, useCallback, useId, memo } from 'react';
import { cn } from '@dice-jar/cn';
import { Button } from '@/ui';
import { Icon } from '@/ui';
import { useDebouncedSave } from '@dice-jar/browser';
import { useLatest } from '@dice-jar/browser';
import { useUndoableRemove } from '@dice-jar/browser';

interface BaseItem {
  id: number;
  text: string;
}

interface PlainItem extends BaseItem {
  variant: 'plain';
}
interface CheckedItem extends BaseItem {
  variant: 'checked';
  checked: boolean;
}
interface WeightedItem extends BaseItem {
  variant: 'checked-weight';
  checked: boolean;
  weight: 1 | 2;
}

type LocalItem = PlainItem | CheckedItem | WeightedItem;

const toLocalPlain = (values: string[], startId: number): PlainItem[] =>
  values.map((text, i) => ({ id: startId + i, variant: 'plain', text }));

const toLocalChecked = (values: { checked: boolean; text: string }[], startId: number): CheckedItem[] =>
  values.map((v, i) => ({ id: startId + i, variant: 'checked', checked: v.checked, text: v.text }));

const toLocalWeighted = (values: { checked: boolean; text: string; weight: 1 | 2 }[], startId: number): WeightedItem[] =>
  values.map((v, i) => ({ id: startId + i, variant: 'checked-weight', checked: v.checked, text: v.text, weight: v.weight }));

interface RowProps {
  item: LocalItem;
  position: number;
  itemLabel: string;
  isFocusTarget: boolean;
  onFocusConsumed: () => void;
  onTextChange: (id: number, text: string) => void;
  onTextBlur: (id: number) => void;
  onCheckedChange: (id: number, checked: boolean) => void;
  onWeightChange: (id: number, weight: 1 | 2) => void;
  onRemove: (id: number) => void;
}

const Row = memo(
  ({
    item,
    position,
    itemLabel,
    isFocusTarget,
    onFocusConsumed,
    onTextChange,
    onTextBlur,
    onCheckedChange,
    onWeightChange,
    onRemove,
  }: RowProps) => {
    const checkId = useId();
    const inputRef = useRef<HTMLInputElement>(null);
    const hasCheckbox = item.variant === 'checked' || item.variant === 'checked-weight';
    const hasWeight = item.variant === 'checked-weight';
    const checked = hasCheckbox ? (item as CheckedItem).checked : false;
    const weight = hasWeight ? (item as WeightedItem).weight : 1;

    useEffect(() => {
      if (isFocusTarget && inputRef.current) {
        inputRef.current.focus();
        onFocusConsumed();
      }
    }, [isFocusTarget, onFocusConsumed]);

    const handleChecked = useCallback(
      (e: React.ChangeEvent<HTMLInputElement>) => onCheckedChange(item.id, e.target.checked),
      [item.id, onCheckedChange],
    );
    const handleText = useCallback(
      (e: React.ChangeEvent<HTMLInputElement>) => onTextChange(item.id, e.target.value),
      [item.id, onTextChange],
    );
    const handleBlur = useCallback(() => onTextBlur(item.id), [item.id, onTextBlur]);
    const handleWeight = useCallback(
      (e: React.ChangeEvent<HTMLSelectElement>) => onWeightChange(item.id, Number(e.target.value) as 1 | 2),
      [item.id, onWeightChange],
    );
    const handleRemove = useCallback(() => onRemove(item.id), [item.id, onRemove]);

    const provisionWrapCx = cn('repeater-field-provision-wrap', weight === 2 && 'repeater-field-provision-wrap__double');
    const provisionIconCx = cn('repeater-field-provision-icon', checked && 'repeater-field-provision-icon--checked');

    return (
      <li className="repeater-field-item">
        {hasCheckbox ? (
          <span className={provisionWrapCx}>
            <input
              type="checkbox"
              id={checkId}
              className="repeater-field-provision-input"
              checked={checked}
              aria-label={`Mark ${itemLabel.toLowerCase()} ${position} as carried`}
              onChange={handleChecked}
            />
            <label htmlFor={checkId} className="repeater-field-provision-label" aria-hidden="true">
              {Array.from({ length: weight }, (_, i) => (
                <span key={`provision-icon-${item.id}-${i}`} className={provisionIconCx}>
                  <Icon name={checked ? 'filled-provisions' : 'empty-provisions'} size="small" />
                </span>
              ))}
            </label>
          </span>
        ) : (
          <span className="repeater-field-bullet" aria-hidden="true">
            ☉
          </span>
        )}

        <input
          ref={inputRef}
          type="text"
          className="repeater-field-input"
          value={item.text}
          placeholder="Item…"
          aria-label={`${itemLabel} ${position}`}
          onChange={handleText}
          onBlur={handleBlur}
        />

        {hasWeight && (
          <select
            className="repeater-field-weight-select"
            value={weight}
            aria-label={`${itemLabel} ${position} weight`}
            onChange={handleWeight}
          >
            <option value={1}>1 load</option>
            <option value={2}>2 load</option>
          </select>
        )}

        <Button
          variant="ghost"
          size="sm"
          icon="close"
          onClick={handleRemove}
          aria-label={`Remove ${itemLabel.toLowerCase()} ${position}`}
          className="repeater-field-remove-btn"
        />
      </li>
    );
  },
);

interface BaseProps {
  addLabel: string;
  itemLabel: string;
  // Optional class on the row list, so a host can align the editable rows with
  // an adjacent static list (e.g. Steading fixed items use the sans body font).
  className?: string;
}

interface PlainProps extends BaseProps {
  variant?: never;
  items: string[];
  onSave: (items: string[]) => Promise<void>;
}

interface CheckedProps extends BaseProps {
  variant: 'checked';
  items: { checked: boolean; text: string }[];
  onSave: (items: { checked: boolean; text: string }[]) => Promise<void>;
}

interface CheckedWeightProps extends BaseProps {
  variant: 'checked-weight';
  items: { checked: boolean; text: string; weight: 1 | 2 }[];
  onSave: (items: { checked: boolean; text: string; weight: 1 | 2 }[]) => Promise<void>;
}

type RepeaterFieldProps = PlainProps | CheckedProps | CheckedWeightProps;

type SaveFn = PlainProps['onSave'] | CheckedProps['onSave'] | CheckedWeightProps['onSave'];

const addBtnCx = cn('repeater-field-add-btn', 'mt-3');

export const RepeaterField = (props: RepeaterFieldProps) => {
  const { addLabel, itemLabel, className } = props;
  const listCx = cn('repeater-field-list', className);

  const nextId = useRef(props.items.length);
  const onSaveRef = useLatest<SaveFn>(props.onSave);

  const variantRef = useRef(props.variant);

  const itemsToLocal = useCallback((items: RepeaterFieldProps['items'], startId: number): LocalItem[] => {
    if (variantRef.current === 'checked') return toLocalChecked(items as { checked: boolean; text: string }[], startId);
    if (variantRef.current === 'checked-weight')
      return toLocalWeighted(items as { checked: boolean; text: string; weight: 1 | 2 }[], startId);
    return toLocalPlain(items as string[], startId);
  }, []);

  const toValues = useCallback((rows: LocalItem[]) => {
    if (variantRef.current === 'checked') return rows.map((r) => ({ checked: (r as CheckedItem).checked, text: r.text }));
    if (variantRef.current === 'checked-weight')
      return rows.map((r) => ({ checked: (r as WeightedItem).checked, text: r.text, weight: (r as WeightedItem).weight }));
    return rows.map((r) => r.text);
  }, []);

  // The lazy initializer calls itemsToLocal, which reads variantRef.current. That
  // ref is set once at mount and never reassigned (variant is fixed per instance),
  // so reading it here is the mount value — safe despite running during render.
  const [local, setLocal] = useState<LocalItem[]>(() => itemsToLocal(props.items, 0));
  const [pendingFocusId, setPendingFocusId] = useState<number | null>(null);
  const lastSavedRef = useRef<string>(JSON.stringify(props.items));

  // Guard: only accept external updates when local state matches last save (no in-flight edits).
  useEffect(() => {
    const incoming = JSON.stringify(props.items);
    if (incoming === lastSavedRef.current) return;
    const localKey = JSON.stringify(toValues(local));
    if (localKey !== lastSavedRef.current) return;
    lastSavedRef.current = incoming;
    // Advance nextId past the incoming length to avoid reusing IDs from prior local additions.
    nextId.current = Math.max(nextId.current, props.items.length);
    setLocal(itemsToLocal(props.items, 0));
    // itemsToLocal and toValues are stable; props.items identity drives this effect.
  }, [props.items, itemsToLocal, local, toValues]);

  const wrappedSave = useCallback(
    async (rows: LocalItem[]) => {
      const values = toValues(rows);
      const key = JSON.stringify(values);
      lastSavedRef.current = key;
      if (variantRef.current === 'checked') {
        await (onSaveRef.current as CheckedProps['onSave'])(values as { checked: boolean; text: string }[]);
      } else if (variantRef.current === 'checked-weight') {
        await (onSaveRef.current as CheckedWeightProps['onSave'])(values as { checked: boolean; text: string; weight: 1 | 2 }[]);
      } else {
        await (onSaveRef.current as PlainProps['onSave'])(values as string[]);
      }
    },
    [toValues, onSaveRef],
  );

  const { onChange: debouncedChange, flush } = useDebouncedSave(wrappedSave, 1500);

  const handleTextChange = useCallback(
    (id: number, text: string) => {
      setLocal((prev) => {
        const next = prev.map((r) => (r.id === id ? { ...r, text } : r));
        debouncedChange(next);
        return next;
      });
    },
    [debouncedChange],
  );

  const handleTextBlur = useCallback(
    (id: number) => {
      setLocal((prev) => {
        const next = prev.map((r) => (r.id === id ? { ...r, text: r.text.trim() } : r));
        flush(next);
        return next;
      });
    },
    [flush],
  );

  const handleCheckedChange = useCallback(
    (id: number, checked: boolean) => {
      setLocal((prev) => {
        const next = prev.map((r) => (r.id === id ? { ...r, checked } : r));
        flush(next);
        return next;
      });
    },
    [flush],
  );

  const handleWeightChange = useCallback(
    (id: number, weight: 1 | 2) => {
      setLocal((prev) => {
        const next = prev.map((r) => (r.id === id ? { ...r, weight } : r));
        flush(next);
        return next;
      });
    },
    [flush],
  );

  const handleAdd = useCallback(() => {
    const id = nextId.current++;
    setPendingFocusId(id);
    setLocal((prev) => {
      // variantRef.current never changes after mount; reading it here is safe.
      const newItem: LocalItem =
        variantRef.current === 'checked'
          ? { id, variant: 'checked', checked: false, text: '' }
          : variantRef.current === 'checked-weight'
            ? { id, variant: 'checked-weight', checked: false, text: '', weight: 1 }
            : { id, variant: 'plain', text: '' };
      return [...prev, newItem];
    });
  }, []);

  // Undo puts a removed row back into the current list through here, so it saves like any other edit.
  const update = useCallback(
    (change: (rows: LocalItem[]) => LocalItem[]) => {
      setLocal((prev) => {
        // A row restored by Undo can share an id with one a remote update re-numbered; give the duplicate a new one.
        const seen = new Set<number>();
        const next = change(prev).map((r) => (seen.has(r.id) ? { ...r, id: nextId.current++ } : (seen.add(r.id), r)));
        flush(next);
        return next;
      });
    },
    [flush],
  );

  const removeWithUndo = useUndoableRemove();
  const localRef = useLatest(local);
  const handleRemove = useCallback(
    (id: number) => {
      const index = localRef.current.findIndex((r) => r.id === id);
      const item = localRef.current[index];
      if (!item) return;
      const label = item.text.trim();
      // A row with no text has nothing to get back.
      if (!label) return update((rows) => rows.filter((r) => r.id !== id));
      removeWithUndo({ label, index, item, update });
    },
    [localRef, removeWithUndo, update],
  );

  const handleFocusConsumed = useCallback(() => setPendingFocusId(null), []);

  return (
    <>
      {local.length > 0 && (
        <ul className={listCx} aria-label={addLabel}>
          {local.map((item, i) => (
            <Row
              key={item.id}
              item={item}
              position={i + 1}
              itemLabel={itemLabel}
              isFocusTarget={pendingFocusId === item.id}
              onFocusConsumed={handleFocusConsumed}
              onTextChange={handleTextChange}
              onTextBlur={handleTextBlur}
              onCheckedChange={handleCheckedChange}
              onWeightChange={handleWeightChange}
              onRemove={handleRemove}
            />
          ))}
        </ul>
      )}
      <Button variant="ghost" size="sm" icon="plus" onClick={handleAdd} className={addBtnCx}>
        {addLabel}
      </Button>
    </>
  );
};
