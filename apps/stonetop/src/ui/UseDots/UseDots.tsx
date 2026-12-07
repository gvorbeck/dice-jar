import { Text } from '../Text/Text';

interface UseDotsProps {
  total: number;
  checked: number;
  onChange: (n: number) => void;
  disabled?: boolean | undefined;
  label?: string | undefined;
  // Overrides the group's aria-label without rendering a visible label (for callers that
  // already render their own visible label elsewhere, e.g. next to or above the dots).
  ariaLabel?: string;
}

export const UseDots = ({ total, checked, onChange, disabled, label, ariaLabel }: UseDotsProps) => {
  const dots = Array.from({ length: total }, (_, i) => {
    const filled = i < checked;
    return (
      <button
        key={`dot-${total}-${i}`}
        type="button"
        className="use-dots__dot field-focus-visible"
        data-filled={filled || undefined}
        aria-label={`Use ${i + 1}`}
        aria-pressed={filled}
        onClick={() => onChange(filled ? i : i + 1)}
        disabled={disabled}
      />
    );
  });
  return (
    <div role="group" className="use-dots" aria-label={ariaLabel ?? label ?? `Uses: ${checked} of ${total}`}>
      {dots}
      {label && (
        <Text as="span" font="serif" size="xs" italic color="muted" className="nowrap" aria-hidden="true">
          {label}
        </Text>
      )}
    </div>
  );
};
