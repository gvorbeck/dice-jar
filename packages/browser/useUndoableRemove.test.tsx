// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { ToastProvider, type ToastEntryProps } from './toast';
import { useUndoableRemove } from './useUndoableRemove';

afterEach(cleanup);

const Entry = ({ item, onAction }: ToastEntryProps) => (
  <div>
    <span data-testid="toast">{item.message}</span>
    {item.action && <button onClick={() => onAction(item.id)}>{item.action.label}</button>}
  </div>
);

const List = ({ start }: { start: string[] }) => {
  const [list, setList] = useState(start);
  const removeWithUndo = useUndoableRemove();
  return (
    <div>
      <ul>
        {list.map((item, index) => (
          <li key={item}>
            {item}
            <button onClick={() => removeWithUndo({ label: item, index, item, update: (change) => setList(change) })}>Remove {item}</button>
          </li>
        ))}
      </ul>
      <button onClick={() => setList((l) => [...l, 'added'])}>Add</button>
    </div>
  );
};

const renderList = (start: string[]) =>
  render(
    <ToastProvider Entry={Entry}>
      <List start={start} />
    </ToastProvider>,
  );
const items = () => screen.queryAllByRole('listitem').map((li) => li.firstChild?.textContent);

describe('useUndoableRemove', () => {
  it('removes the row and says what was removed', () => {
    renderList(['rope', 'torch']);
    fireEvent.click(screen.getByRole('button', { name: 'Remove torch' }));
    expect(items()).toEqual(['rope']);
    expect(screen.getByTestId('toast').textContent).toBe('Removed torch');
  });

  it('undo puts the row back where it was', () => {
    renderList(['rope', 'torch', 'sword']);
    fireEvent.click(screen.getByRole('button', { name: 'Remove torch' }));
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(items()).toEqual(['rope', 'torch', 'sword']);
  });

  it('undo keeps a row added after the removal', () => {
    renderList(['rope', 'torch']);
    fireEvent.click(screen.getByRole('button', { name: 'Remove rope' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(items()).toEqual(['rope', 'torch', 'added']);
  });

  it('undo goes to the end when the list got shorter', () => {
    renderList(['rope', 'torch', 'sword']);
    fireEvent.click(screen.getByRole('button', { name: 'Remove sword' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove torch' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Undo' })[0]!);
    expect(items()).toEqual(['rope', 'sword']);
  });

  it('closes the toast when the list leaves the screen', () => {
    vi.useFakeTimers();
    try {
      const { rerender } = renderList(['rope']);
      fireEvent.click(screen.getByRole('button', { name: 'Remove rope' }));
      rerender(<ToastProvider Entry={Entry}>{null}</ToastProvider>);
      act(() => void vi.advanceTimersByTime(300));
      expect(screen.queryByTestId('toast')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
