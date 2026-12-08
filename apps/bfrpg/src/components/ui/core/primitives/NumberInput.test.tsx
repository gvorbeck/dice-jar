import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Field } from '@dice-jar/browser';
import NumberInput from './NumberInput';

describe('NumberInput', () => {
  it('takes its name from the Field around it', () => {
    render(
      <Field label="Amount">
        <NumberInput value={3} />
      </Field>,
    );
    expect(screen.getByLabelText('Amount')).toHaveValue(3);
  });
});
