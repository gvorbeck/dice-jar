import { BEAST_OF_LEGEND_ITEMS } from '@/rules/companion';
import { CheckboxGroup, Text } from '@/ui';
import { PlaybookSection } from '@/playbook/PlaybookSection';

interface BeastOfLegendProps {
  beastOfLegend: Record<string, boolean>;
  onBeastOfLegendChange: (id: string, checked: boolean) => void;
}

export const BeastOfLegend = ({ beastOfLegend, onBeastOfLegendChange }: BeastOfLegendProps) => (
  <PlaybookSection title="Beast of Legend">
    <Text size="xs" color="muted" leading="normal">
      Each time you take Beast of Legend, pick 1:
    </Text>
    <CheckboxGroup items={BEAST_OF_LEGEND_ITEMS} checked={beastOfLegend} onChange={onBeastOfLegendChange} />
  </PlaybookSection>
);
