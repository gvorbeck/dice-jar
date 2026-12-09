import { Button, Tooltip } from '@dice-jar/browser';
import { List, Icon, Text } from '@/ui';
import { RepeaterField } from '@/ui/RepeaterField/RepeaterField';

interface ImprovementItem {
  id: string;
  label: string;
}

interface ImprovementListProps {
  fixedItems: string[];
  improvementItems: ImprovementItem[];
  extraItems?: string[];
  customItems: string[] | undefined;
  improvements: Record<string, boolean>;
  onSave: (items: string[]) => Promise<void>;
  addLabel: string;
  itemLabel: string;
  // Starting items the GM has removed (e.g. a requisitioned horse died) and a callback to
  // remove another — undefined/omitted keeps a section read-only (no callers currently opt out).
  removedFixedItems?: string[];
  onRemoveFixed?: (label: string) => void;
}

export const ImprovementList = ({
  fixedItems,
  improvementItems,
  extraItems = [],
  customItems = [],
  improvements,
  onSave,
  addLabel,
  itemLabel,
  removedFixedItems = [],
  onRemoveFixed,
}: ImprovementListProps) => {
  const removedSet = new Set(removedFixedItems);

  // Improvement-derived items already have an undo path (unchecking the improvement), so only
  // the true starting items and GM-granted extras — which have no other removal path — get a
  // remove button.
  const removableFixed = fixedItems.filter((label) => !removedSet.has(label));
  const removableExtra = extraItems.filter((label) => !removedSet.has(label));

  const allFixed = [
    ...removableFixed.map((label) => ({ id: label, label, fromImprovement: false, removable: true })),
    ...improvementItems
      .filter((imp) => improvements[imp.id])
      .map(({ id, label }) => ({ id, label, fromImprovement: true, removable: false })),
    ...removableExtra.map((label) => ({ id: label, label, fromImprovement: true, removable: true })),
  ];

  const listItems = allFixed.map(({ id, label, fromImprovement, removable }) => (
    <span key={id} className="improvement-list-fixed-item">
      <Text as="span">{label}</Text>
      {fromImprovement && (
        <Tooltip content="Added by a completed improvement" side="top" plain>
          <Icon name="info" size="small" className="improvement-list-info-icon" />
        </Tooltip>
      )}
      {removable && onRemoveFixed && (
        <Button
          variant="ghost"
          size="sm"
          icon={<Icon name="close" size="small" />}
          onPress={() => onRemoveFixed(label)}
          aria-label={`Remove ${label}`}
          className="improvement-list-remove-fixed-btn"
        />
      )}
    </span>
  ));

  return (
    <div className="col gap-1">
      <List variant="bullet" items={listItems} />
      <RepeaterField
        items={customItems}
        onSave={onSave}
        addLabel={addLabel}
        itemLabel={itemLabel}
        className="improvement-list-custom-list"
      />
    </div>
  );
};
