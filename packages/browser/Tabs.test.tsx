// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Tab, TabList, TabPanel, TabPanels, Tabs } from './Tabs';

afterEach(cleanup);

const Sample = ({
  keepMounted,
  ...props
}: {
  defaultValue?: string;
  value?: string;
  onValueChange?: (v: string) => void;
  keepMounted?: boolean;
}) => (
  <Tabs {...props} className="wide">
    <TabList aria-label="Demo">
      <Tab value="a">A</Tab>
      <Tab value="b">B</Tab>
    </TabList>
    <TabPanels>
      <TabPanel value="a" keepMounted={keepMounted}>
        panel a
      </TabPanel>
      <TabPanel value="b" keepMounted={keepMounted}>
        panel b
      </TabPanel>
    </TabPanels>
  </Tabs>
);

describe('Tabs', () => {
  it('starts on defaultValue and switches on click', async () => {
    render(<Sample defaultValue="b" />);
    expect(screen.getByRole('tab', { name: 'B' }).getAttribute('aria-selected')).toBe('true');
    await userEvent.click(screen.getByRole('tab', { name: 'A' }));
    expect(screen.getByText('panel a')).toBeTruthy();
    expect(screen.queryByText('panel b')).toBeNull();
  });

  it('reports the chosen value and follows a controlled value', async () => {
    const onValueChange = vi.fn();
    const { rerender } = render(<Sample value="a" onValueChange={onValueChange} />);
    await userEvent.click(screen.getByRole('tab', { name: 'B' }));
    expect(onValueChange).toHaveBeenCalledWith('b');
    expect(screen.getByText('panel a')).toBeTruthy(); // controlled: stays until the parent changes it
    rerender(<Sample value="b" onValueChange={onValueChange} />);
    expect(screen.getByText('panel b')).toBeTruthy();
  });

  it('adds the class you pass to the root', () => {
    const { container } = render(<Sample defaultValue="a" />);
    expect(container.querySelector('.tabs.wide')).not.toBeNull();
  });

  it('with keepMounted, mounts a panel when first shown and keeps it after', async () => {
    render(<Sample defaultValue="a" keepMounted />);
    expect(screen.getByText('panel a')).toBeTruthy();
    expect(screen.queryByText('panel b')).toBeNull();
    await userEvent.click(screen.getByRole('tab', { name: 'B' }));
    expect(screen.getByText('panel b')).toBeTruthy();
    await userEvent.click(screen.getByRole('tab', { name: 'A' }));
    expect(screen.getByText('panel b').closest('[hidden]')).not.toBeNull();
  });
});

describe('Tabs scrolling to the selected tab', () => {
  // jsdom has no layout: the list is 100 wide, and the selected tab sits at 150-250, right of it.
  const place = () =>
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const [left, right] =
        this.getAttribute('role') === 'tablist' ? [0, 100] : this.getAttribute('aria-selected') === 'true' ? [150, 250] : [0, 50];
      return { left, right, top: 0, bottom: 0, width: right - left, height: 0, x: left, y: 0, toJSON: () => ({}) };
    });

  it('scrolls a tab that a link selects into view', async () => {
    const rect = place();
    const { rerender } = render(<Sample value="a" />);
    expect(screen.getByRole('tablist').scrollLeft).toBe(0);
    rerender(<Sample value="b" />);
    await waitFor(() => expect(screen.getByRole('tablist').scrollLeft).toBe(150));
    rect.mockRestore();
  });

  it('scrolls a tab that is selected from the start', async () => {
    const rect = place();
    render(<Sample value="b" />);
    await waitFor(() => expect(screen.getByRole('tablist').scrollLeft).toBe(150));
    rect.mockRestore();
  });
});
