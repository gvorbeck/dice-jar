import { Button } from '@dice-jar/browser';
import { Icon, Text } from '@/ui';

interface ArcanaCardHeaderProps {
  id: string;
  name: string;
  tags?: string | undefined;
  // Minor arcana carry a provisions weight; rendered as that many empty-provisions diamonds.
  weight?: number | undefined;
  onRemove: () => void;
}

// The card title row shared by major and minor arcana: name, optional weight + tags, and the remove
// button. Minor cards pass a weight; major cards omit it.
export const ArcanaCardHeader = ({ id, name, tags, weight, onRemove }: ArcanaCardHeaderProps) => (
  <div className="flex start gap-2">
    <div className="arcana-card__header-text">
      <Text font="serif" weight="bold">
        {name}
      </Text>
      {(weight !== undefined || tags) && (
        <div className="row gap-2">
          {weight !== undefined && (
            <span className="arcana-card__header-provisions">
              {Array.from({ length: weight }).map((_, i) => (
                <Icon key={`prov-${id}-${i}`} name="empty-provisions" size="small" aria-label="provisions" />
              ))}
            </span>
          )}
          {tags && (
            <Text as="span" font="serif" italic color="muted">
              {tags}
            </Text>
          )}
        </div>
      )}
    </div>
    <Button
      size="md"
      variant="ghost"
      icon={<Icon name="close" size="small" />}
      onPress={onRemove}
      aria-label={`Remove ${name}`}
      className="arcana-card__header-remove-btn"
    />
  </div>
);
