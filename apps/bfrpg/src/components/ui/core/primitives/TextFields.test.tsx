import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import TextArea from './TextArea';
import TextInput from './TextInput';

describe('text fields', () => {
  it('mark size, error and clear button as data attributes on the input', () => {
    render(<TextInput aria-label="Name" value="Bo" onChange={() => {}} size="lg" error showClearButton />);
    const input = screen.getByLabelText('Name');
    expect(input).toHaveAttribute('data-size', 'lg');
    expect(input).toHaveAttribute('data-error', 'true');
    expect(input).toHaveAttribute('data-clearable', 'true');
  });

  it('leave the flags off when they do not apply', () => {
    render(<TextArea label="Notes" value="" onChange={() => {}} resize="both" />);
    const area = screen.getByLabelText('Notes');
    expect(area).toHaveAttribute('data-resize', 'both');
    expect(area).not.toHaveAttribute('data-error');
    expect(area).not.toHaveAttribute('data-clearable');
  });
});
