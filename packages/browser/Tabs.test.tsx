// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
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
