import '@/utils'; // first: validation/rules and utils import each other, and this order is the one that loads
import '@/components'; // and the UI barrel before the component: its modules import each other too
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { EquipmentPack } from '@/types';
import EquipmentPackCard from './EquipmentPackCard';

const pack = { id: 'p', name: 'Basic Pack', description: 'Kit.', cost: 7, weight: 5, items: [] } as unknown as EquipmentPack;

describe('EquipmentPackCard', () => {
  it('can be chosen with the keyboard', async () => {
    const onSelect = vi.fn();
    render(<EquipmentPackCard pack={pack} isSelected={false} isRecommended={false} isAffordable characterClasses="" onSelect={onSelect} />);
    screen.getByRole('button', { name: 'Choose Basic Pack' }).focus();
    await userEvent.setup().keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(pack);
  });
});
