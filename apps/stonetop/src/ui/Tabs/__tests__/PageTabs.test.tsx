import { afterEach, describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PageTabs } from '../PageTabs';

const TABS = [
  { id: 'one', label: 'One', content: <p>First panel</p> },
  { id: 'two', label: 'Two', content: <p>Second panel</p> },
];

const Sample = ({ onAdd }: { onAdd?: () => void }) => {
  const [active, setActive] = useState(0);
  return <PageTabs tabs={TABS} activeIndex={active} onActiveChange={setActive} aria-label="Example" onAdd={onAdd} />;
};

afterEach(() => vi.restoreAllMocks());

describe('PageTabs', () => {
  it('shows the active tab and keeps a visited panel mounted but hidden', async () => {
    render(<Sample />);
    expect(screen.getByRole('tab', { name: 'One' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.queryByText('Second panel')).toBeNull();

    await userEvent.click(screen.getByRole('tab', { name: 'Two' }));
    expect(screen.getByText('Second panel').closest('[hidden]')).toBeNull();
    expect(screen.getByText('First panel').closest('[hidden]')).not.toBeNull();
  });

  it('reports the index of the tab clicked', async () => {
    const onActiveChange = vi.fn();
    render(<PageTabs tabs={TABS} activeIndex={0} onActiveChange={onActiveChange} aria-label="Example" />);
    await userEvent.click(screen.getByRole('tab', { name: 'Two' }));
    expect(onActiveChange).toHaveBeenCalledWith(1);
  });

  it('has an add button only when onAdd is given', async () => {
    const onAdd = vi.fn();
    const { rerender } = render(<Sample />);
    expect(screen.queryByRole('button', { name: 'Add an insert' })).toBeNull();
    rerender(<Sample onAdd={onAdd} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add an insert' }));
    expect(onAdd).toHaveBeenCalledOnce();
  });

  it('draws the add button with a tooltip that gets a real element, with no console error', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<Sample onAdd={() => {}} />);
    expect(error.mock.calls.filter((c) => String(c[0]).includes('Focusable'))).toEqual([]);
  });

  it('shows the first tab when activeIndex is outside the tabs', () => {
    render(<PageTabs tabs={TABS} activeIndex={5} onActiveChange={() => {}} aria-label="Example" />);
    expect(screen.getByRole('tab', { name: 'One' }).getAttribute('aria-selected')).toBe('true');
  });
});
