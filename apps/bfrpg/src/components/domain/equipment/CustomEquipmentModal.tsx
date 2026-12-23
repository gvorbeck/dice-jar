import { CLEAR } from '@/components/ui/core/primitives/ClearIcon';
import { Button, Field, NumField } from '@dice-jar/browser';
import { useCallback, useState } from 'react';
import { Modal } from '@/components/modals';
import { Select } from '@dice-jar/browser';
import { Typography } from '@/components/ui/core/display';
import { useFormValidation } from '@/hooks';
import type { Equipment } from '@/types';

interface CustomEquipmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEquipmentAdd: (equipment: Equipment) => void;
}

const EQUIPMENT_CATEGORIES = [
  { value: 'weapon', label: 'Weapon' },
  { value: 'armor', label: 'Armor' },
  { value: 'shield', label: 'Shield' },
  { value: 'tool', label: 'Tool' },
  { value: 'gear', label: 'Adventuring Gear' },
  { value: 'container', label: 'Container' },
  { value: 'trade-good', label: 'Trade Good' },
  { value: 'beasts-of-burden', label: 'Animal/Mount' },
  { value: 'other', label: 'Other' },
];

const WEAPON_TYPES = [
  { value: 'melee', label: 'Melee' },
  { value: 'missile', label: 'Missile/Ranged' },
  { value: 'both', label: 'Both' },
];

const WEAPON_SIZES = [
  { value: 'S', label: 'Small' },
  { value: 'M', label: 'Medium' },
  { value: 'L', label: 'Large' },
];

const CURRENCIES = [
  { value: 'gp', label: 'Gold Pieces (gp)' },
  { value: 'sp', label: 'Silver Pieces (sp)' },
  { value: 'cp', label: 'Copper Pieces (cp)' },
];

export default function CustomEquipmentModal({ isOpen, onClose, onEquipmentAdd }: CustomEquipmentModalProps) {
  const initialFormData: Partial<Equipment> = {
    name: '',
    costValue: 0,
    costCurrency: 'gp' as const,
    weight: 0,
    category: '',
    amount: 1,
    description: '',
  };

  const {
    formData,
    setFormData,
    handleFieldChange,
    resetForm,
    isValid: baseIsValid,
  } = useFormValidation(initialFormData, (data) => Boolean(data.name && data.category), onClose);

  // Each opening starts empty: a number box keeps what was typed even when the closing window reset the form.
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (wasOpen !== isOpen) {
    setWasOpen(isOpen);
    if (isOpen) setFormData(initialFormData);
  }

  const handleFieldChangeTyped = useCallback(
    (field: keyof Equipment, value: string | number | [number, number, number] | string[]) => {
      handleFieldChange(field, value);
    },
    [handleFieldChange],
  );

  const handleReset = useCallback(() => {
    resetForm();
  }, [resetForm]);

  const handleSubmit = useCallback(() => {
    if (!formData.name || !formData.category) return;

    // Build equipment object, only including defined values
    const newEquipment: Equipment = {
      name: formData.name,
      costValue: formData.costValue || 0,
      costCurrency: formData.costCurrency || 'gp',
      weight: formData.weight || 0,
      category: formData.category,
      amount: formData.amount || 1,
      wearing: false,
    };

    // Add optional fields only if they have values
    if (formData.subCategory) {
      newEquipment.subCategory = formData.subCategory;
    }

    if (formData.description) {
      newEquipment.description = formData.description;
    }

    if (formData.acBonus) {
      newEquipment.acBonus = formData.acBonus;
    }

    // Weapon properties - only add if they have values
    if (formData.size) {
      newEquipment.size = formData.size;
    }

    if (formData.damage) {
      newEquipment.damage = formData.damage;
    }

    if (formData.twoHandedDamage) {
      newEquipment.twoHandedDamage = formData.twoHandedDamage;
    }

    if (formData.type) {
      newEquipment.type = formData.type;
    }

    if (formData.range && formData.range.some((r) => r > 0)) {
      newEquipment.range = formData.range;
    }

    if (formData.ammo && formData.ammo.length > 0 && formData.ammo.some((a) => a.trim())) {
      newEquipment.ammo = formData.ammo.filter((a) => a.trim());
    }

    // Armor properties - only add if they have values
    if (formData.AC !== undefined && formData.AC !== '') {
      newEquipment.AC = formData.AC;
    }

    if (formData.missileAC) {
      newEquipment.missileAC = formData.missileAC;
    }

    // Animal properties - only add if they have values
    if (formData.lowCapacity && formData.lowCapacity > 0) {
      newEquipment.lowCapacity = formData.lowCapacity;
    }

    if (formData.capacity && formData.capacity > 0) {
      newEquipment.capacity = formData.capacity;
    }

    if (formData.animalWeight && formData.animalWeight > 0) {
      newEquipment.animalWeight = formData.animalWeight;
    }

    // Other properties - only add if they have values
    if (formData.gold && formData.gold > 0) {
      newEquipment.gold = formData.gold;
    }

    onEquipmentAdd(newEquipment);
    handleReset();
  }, [formData, onEquipmentAdd, handleReset]);

  const handleCancel = handleReset;

  const isWeapon = formData.category === 'weapon';
  const isArmor = formData.category === 'armor' || formData.category === 'shield';
  const isAnimal = formData.category === 'beasts-of-burden';
  const isValid = baseIsValid;

  const handleArmorClassChange = (value: string) => {
    // Try to parse as number, otherwise store as string
    const numValue = parseInt(value);
    handleFieldChangeTyped('AC', isNaN(numValue) ? value : numValue);
  };
  const handleLongRangeChange = (numValue: number) => {
    const currentRange = formData.range || [0, 0, 0];
    handleFieldChangeTyped('range', [currentRange[0], currentRange[1], numValue] as [number, number, number]);
  };
  const handleMediumRangeChange = (numValue: number) => {
    const currentRange = formData.range || [0, 0, 0];
    handleFieldChangeTyped('range', [currentRange[0], numValue, currentRange[2]] as [number, number, number]);
  };
  const handleShortRangeChange = (numValue: number) => {
    const currentRange = formData.range || [0, 0, 0];
    handleFieldChangeTyped('range', [numValue, currentRange[1], currentRange[2]] as [number, number, number]);
  };
  return (
    <Modal isOpen={isOpen} onClose={handleCancel} title="Create Custom Equipment" size="lg">
      <div className="custom-form">
        {/* Basic Information */}
        <div className="custom-block">
          <Typography variant="body" weight="medium">
            Basic Information
          </Typography>

          {/* Name */}
          <Field
            label="Name"
            required
            value={formData.name || ''}
            onChange={(value) => handleFieldChangeTyped('name', value)}
            placeholder="Enter equipment name..."
            clearable={CLEAR}
          />

          {/* Category */}
          <Select
            visible
            label="Category"
            options={EQUIPMENT_CATEGORIES}
            value={formData.category || ''}
            onChange={(value) => handleFieldChangeTyped('category', value)}
            placeholder="Select a category..."
            required
          />

          {/* Sub-Category */}
          <Field
            label="Sub-Category (Optional)"
            value={formData.subCategory || ''}
            onChange={(value) => handleFieldChangeTyped('subCategory', value)}
            placeholder="e.g., Longsword, Chain Mail, etc."
            clearable={CLEAR}
          />

          {/* Description */}
          <Field
            label="Description (Optional)"
            value={formData.description || ''}
            onChange={(value) => handleFieldChangeTyped('description', value)}
            placeholder="Describe this equipment's appearance, properties, or special features..."
            rows={3}
            area
          />
        </div>

        {/* Basic Properties */}
        <div className="custom-block form-section">
          <Typography variant="body" weight="medium">
            Basic Properties
          </Typography>

          {/* Amount */}
          <NumField
            label="Amount"
            value={formData.amount || 1}
            onChange={(value) => handleFieldChangeTyped('amount', value)}
            min={1}
            inputClassName="text-input text-input--number"
            size="md"
          />

          {/* Cost */}
          <div className="custom-grid">
            <NumField
              label="Cost Value"
              value={formData.costValue || 0}
              onChange={(value) => handleFieldChangeTyped('costValue', value)}
              decimals
              inputClassName="text-input text-input--number"
              size="md"
            />
            <Select
              visible
              label="Currency"
              options={CURRENCIES}
              value={formData.costCurrency || 'gp'}
              onChange={(value) => handleFieldChangeTyped('costCurrency', value as 'gp' | 'sp' | 'cp')}
            />
          </div>

          {/* Weight */}
          <NumField
            label="Weight (lbs)"
            value={formData.weight || 0}
            onChange={(value) => handleFieldChangeTyped('weight', value)}
            decimals
            inputClassName="text-input text-input--number"
            size="md"
          />

          {/* AC bonus */}
          <NumField
            label="AC Bonus (Optional)"
            value={formData.acBonus || 0}
            onChange={(value) => handleFieldChangeTyped('acBonus', value)}
            min={-99}
            inputClassName="text-input text-input--number"
            size="md"
          />
        </div>

        {/* Weapon-specific fields */}
        {isWeapon && (
          <div className="custom-block form-section">
            <Typography variant="body" weight="medium">
              Weapon Properties
            </Typography>

            {/* Weapon Type */}
            <Select
              visible
              label="Weapon Type"
              options={WEAPON_TYPES}
              value={formData.type || ''}
              onChange={(value) => handleFieldChangeTyped('type', value as 'melee' | 'missile' | 'both')}
              placeholder="Select weapon type..."
            />

            {/* Weapon Size */}
            <Select
              visible
              label="Size"
              options={WEAPON_SIZES}
              value={formData.size || ''}
              onChange={(value) => handleFieldChangeTyped('size', value as 'S' | 'M' | 'L')}
              placeholder="Select weapon size..."
            />

            {/* Damage */}
            <Field
              label="Damage"
              value={formData.damage || ''}
              onChange={(value) => handleFieldChangeTyped('damage', value)}
              placeholder="e.g., 1d8, 1d6+1, etc."
              clearable={CLEAR}
            />

            {/* Two-Handed Damage */}
            <Field
              label="Two-Handed Damage (Optional)"
              value={formData.twoHandedDamage || ''}
              onChange={(value) => handleFieldChangeTyped('twoHandedDamage', value)}
              placeholder="e.g., 1d10 (if different when used two-handed)"
              clearable={CLEAR}
            />

            {/* Range (for missile weapons) */}
            {(formData.type === 'missile' || formData.type === 'both') && (
              <Field label="Range (Short/Medium/Long in feet)">
                <div className="custom-grid" data-cols="3">
                  <div>
                    <span className="custom-sub">Short</span>
                    <NumField
                      aria-label="Short range"
                      value={formData.range?.[0] || 0}
                      onChange={handleShortRangeChange}
                      inputClassName="text-input text-input--number"
                      size="md"
                    />
                  </div>
                  <div>
                    <span className="custom-sub">Medium</span>
                    <NumField
                      aria-label="Medium range"
                      value={formData.range?.[1] || 0}
                      onChange={handleMediumRangeChange}
                      inputClassName="text-input text-input--number"
                      size="md"
                    />
                  </div>
                  <div>
                    <span className="custom-sub">Long</span>
                    <NumField
                      aria-label="Long range"
                      value={formData.range?.[2] || 0}
                      onChange={handleLongRangeChange}
                      inputClassName="text-input text-input--number"
                      size="md"
                    />
                  </div>
                </div>
              </Field>
            )}

            {/* Ammunition */}
            {(formData.type === 'missile' || formData.type === 'both') && (
              <Field
                label="Ammunition Types (Optional)"
                hint="Separate multiple types with commas"
                value={formData.ammo?.join(', ') || ''}
                onChange={(value) => handleFieldChangeTyped('ammo', value ? value.split(', ').map((s) => s.trim()) : [])}
                placeholder="e.g., arrows, bolts, stones"
                clearable={CLEAR}
              />
            )}
          </div>
        )}

        {/* Armor-specific fields */}
        {isArmor && (
          <div className="custom-block form-section">
            <Typography variant="body" weight="medium">
              Armor Properties
            </Typography>

            {/* Armor Class */}
            <Field
              label="Armor Class (AC)"
              value={formData.AC?.toString() || ''}
              onChange={handleArmorClassChange}
              placeholder="e.g., 14, 12+Dex, etc."
              clearable={CLEAR}
            />

            {/* Missile AC */}
            <Field
              label="Missile AC (Optional)"
              value={formData.missileAC || ''}
              onChange={(value) => handleFieldChangeTyped('missileAC', value)}
              placeholder="e.g., 13 (if different from normal AC)"
              clearable={CLEAR}
            />
          </div>
        )}

        {/* Animal/Mount specific fields */}
        {isAnimal && (
          <div className="custom-block form-section">
            <Typography variant="body" weight="medium">
              Animal/Mount Properties
            </Typography>

            {/* Animal Weight */}
            <NumField
              label="Animal Weight (lbs)"
              value={formData.animalWeight || 0}
              onChange={(value) => handleFieldChangeTyped('animalWeight', value)}
              inputClassName="text-input text-input--number"
              size="md"
            />

            {/* Load Capacities */}
            <div className="custom-grid">
              <NumField
                label="Low Capacity (lbs)"
                value={formData.lowCapacity || 0}
                onChange={(value) => handleFieldChangeTyped('lowCapacity', value)}
                inputClassName="text-input text-input--number"
                size="md"
              />
              <NumField
                label="Max Capacity (lbs)"
                value={formData.capacity || 0}
                onChange={(value) => handleFieldChangeTyped('capacity', value)}
                inputClassName="text-input text-input--number"
                size="md"
              />
            </div>
          </div>
        )}

        {/* Special fields for equipment with gold value */}
        {formData.category === 'trade-good' && (
          <div className="custom-block form-section">
            <Typography variant="body" weight="medium">
              Trade Good Properties
            </Typography>

            <NumField
              label="Gold Value (if applicable)"
              value={formData.gold || 0}
              onChange={(value) => handleFieldChangeTyped('gold', value)}
              decimals
              placeholder="Gold pieces value"
              inputClassName="text-input text-input--number"
              size="md"
            />
          </div>
        )}
      </div>

      {/* Modal Actions */}
      <div className="custom-actions">
        <Button onPress={handleCancel} variant="secondary" size="md">
          Cancel
        </Button>
        <Button onPress={handleSubmit} variant="primary" size="md" disabled={!isValid}>
          Create Equipment
        </Button>
      </div>
    </Modal>
  );
}
