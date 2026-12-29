import { Button, Tooltip } from '@dice-jar/browser';
import { useCallback } from 'react';
import { Text, Icon } from '@/ui';
import type { SteadingPlace } from '@/model';

interface PlaceRowProps {
  place: SteadingPlace;
  onEdit: (place: SteadingPlace) => void;
  onRemove: (id: string) => void;
}

export const PlaceRow = ({ place, onEdit, onRemove }: PlaceRowProps) => {
  const handleEdit = useCallback(() => onEdit(place), [onEdit, place]);
  const handleRemove = useCallback(() => onRemove(place.id), [onRemove, place.id]);
  return (
    <div className="place-row" role="listitem">
      <div className="place-row__info">
        <Text as="span" className="place-row__name">
          {place.name}
        </Text>
        {place.tags && place.tags.length > 0 && (
          <div className="flex wrap gap-1">
            {place.tags.map((t) => (
              <span key={t} className="place-row__tag place-row__pill">
                {t}
              </span>
            ))}
          </div>
        )}
        {place.notes && (
          <Text as="span" size="xs" color="muted">
            {place.notes}
          </Text>
        )}
      </div>
      <div className="place-row__actions">
        <Button variant="ghost" size="sm" onPress={handleEdit} aria-label={`Edit ${place.name}`}>
          Edit
        </Button>
        <Tooltip content="Remove place">
          <Button
            variant="ghost"
            size="sm"
            icon={<Icon name="trash" size="small" />}
            onPress={handleRemove}
            aria-label={`Remove ${place.name}`}
          />
        </Tooltip>
      </div>
    </div>
  );
};
