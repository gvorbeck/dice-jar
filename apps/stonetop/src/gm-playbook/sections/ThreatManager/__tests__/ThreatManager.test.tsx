import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { addToastSpy, toastModuleMock } from '@/test/toastMock';

vi.mock('@dice-jar/browser/toast', () => toastModuleMock());

import { ThreatManager } from '../ThreatManager';
import type { Threat } from '@/model';

const threat = (id: string, overrides: Partial<Threat> = {}): Threat => ({
  id,
  name: `Threat ${id}`,
  type: 'villain',
  tracker: 'nearby',
  ...overrides,
});

type Transform = (t: Threat) => Threat;

let onAdd: ReturnType<typeof vi.fn<(t: Threat) => Promise<void>>>;
let onUpdate: ReturnType<typeof vi.fn<(id: string, transform: Transform) => Promise<void>>>;
let onRemove: ReturnType<typeof vi.fn<(id: string) => Promise<void>>>;

beforeEach(() => {
  onAdd = vi.fn().mockResolvedValue(undefined);
  onUpdate = vi.fn().mockResolvedValue(undefined);
  onRemove = vi.fn().mockResolvedValue(undefined);
  addToastSpy.mockClear();
});

const renderManager = (threats: Threat[]) =>
  render(<ThreatManager threats={threats} onAdd={onAdd} onUpdate={onUpdate} onRemove={onRemove} />);

// Runs the last transform the manager sent on a threat, as the saver would, and returns the result.
const appliedTo = (current: Threat): Threat => {
  const [id, transform] = onUpdate.mock.calls.at(-1)!;
  expect(id).toBe(current.id);
  return transform(current);
};

const open = async (name: RegExp) => {
  await userEvent.click(screen.getByRole('button', { name }));
};

describe('ThreatManager list', () => {
  it('shows an empty state and the notes warning with no threats', () => {
    renderManager([]);
    expect(screen.getByText(/no threats yet/i)).toBeInTheDocument();
    expect(screen.getByText(/everyone in this game can see/i)).toBeInTheDocument();
  });

  it('groups threats under their tracker, in the order given', () => {
    renderManager([
      threat('a', { name: 'Blight', tracker: 'homefront' }),
      threat('b', { name: 'Bandits', tracker: 'nearby' }),
      threat('c', { name: 'The Hag', tracker: 'distant' }),
      threat('d', { name: 'Wolves', tracker: 'nearby' }),
    ]);
    const group = (label: string) => screen.getByRole('region', { name: label });
    expect(within(group('Homefront')).getByText('Blight')).toBeInTheDocument();
    expect(
      within(group('Nearby'))
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual([expect.stringContaining('Bandits'), expect.stringContaining('Wolves')]);
    expect(within(group('Distant')).getByText('The Hag')).toBeInTheDocument();
  });

  it('shows name, type, instinct and the next unticked portent on a closed card', () => {
    renderManager([
      threat('a', {
        name: 'Blight',
        type: 'affliction',
        instinct: 'to spread',
        portents: [
          { id: 'p1', text: 'Crops fail', done: true },
          { id: 'p2', text: 'Cattle sicken', done: false },
        ],
      }),
    ]);
    const card = screen.getByRole('button', { name: /Blight/ });
    expect(card).toHaveTextContent('Affliction');
    expect(card).toHaveTextContent('to spread');
    expect(card).toHaveTextContent('Cattle sicken');
    expect(card).not.toHaveTextContent('Crops fail');
    expect(card).toHaveAttribute('aria-expanded', 'false');
  });

  it('moves crossed-off threats to a Crossed off list', async () => {
    renderManager([threat('a', { name: 'Blight' }), threat('b', { name: 'Old feud', crossedOff: true })]);
    expect(screen.getByRole('region', { name: 'Nearby' })).not.toHaveTextContent('Old feud');
    await userEvent.click(screen.getByRole('button', { name: /crossed off/i }));
    expect(screen.getByText('Old feud')).toBeInTheDocument();
  });
});

describe('ThreatManager add', () => {
  it('adds a threat with a name, type and tracker', async () => {
    renderManager([]);
    await userEvent.click(screen.getByRole('button', { name: /add threat/i }));
    await userEvent.type(screen.getByRole('textbox', { name: /^name/i }), 'Blight');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: /type/i }), 'affliction');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: /tracker/i }), 'homefront');
    await userEvent.click(screen.getByRole('button', { name: /save threat/i }));

    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onAdd).toHaveBeenCalledWith({ id: expect.any(String), name: 'Blight', type: 'affliction', tracker: 'homefront' });
  });

  it('opens a blank form the second time', async () => {
    renderManager([]);
    await userEvent.click(screen.getByRole('button', { name: /add threat/i }));
    await userEvent.type(screen.getByRole('textbox', { name: /^name/i }), 'Blight');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: /type/i }), 'affliction');
    await userEvent.click(screen.getByRole('button', { name: /save threat/i }));

    await userEvent.click(screen.getByRole('button', { name: /add threat/i }));
    expect(screen.getByRole('textbox', { name: /^name/i })).toHaveValue('');
    expect(screen.getByRole('combobox', { name: /type/i })).toHaveValue('villain');
  });

  it('does not save a threat with a blank name', async () => {
    renderManager([]);
    await userEvent.click(screen.getByRole('button', { name: /add threat/i }));
    expect(screen.getByRole('button', { name: /save threat/i })).toBeDisabled();
    expect(onAdd).not.toHaveBeenCalled();
  });
});

describe('ThreatManager card', () => {
  it('saves an edited instinct on blur, as a change to that threat only', async () => {
    const t = threat('a', { name: 'Blight' });
    renderManager([t]);
    await open(/Blight/);
    await userEvent.type(screen.getByRole('textbox', { name: /instinct/i }), 'to spread');
    await userEvent.tab();

    await waitFor(() => expect(onUpdate).toHaveBeenCalled());
    expect(appliedTo(t)).toEqual({ ...t, instinct: 'to spread' });
  });

  it('saves a new tracker', async () => {
    const t = threat('a', { name: 'Blight', tracker: 'distant' });
    renderManager([t]);
    await open(/Blight/);
    await userEvent.selectOptions(screen.getByRole('combobox', { name: /tracker/i }), 'homefront');
    expect(appliedTo(t)).toEqual({ ...t, tracker: 'homefront' });
  });

  it('saves a new type and shows the moves of that type', async () => {
    const t = threat('a', { name: 'Blight', type: 'villain' });
    renderManager([t]);
    await open(/Blight/);
    await userEvent.click(screen.getByRole('button', { name: /threat moves/i }));
    expect(screen.getByText('Take a prisoner')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByRole('combobox', { name: /type/i }), 'beast');
    expect(appliedTo(t)).toEqual({ ...t, type: 'beast' });
  });

  it('adds a portent with an id, empty text and not done', async () => {
    const t = threat('a', { name: 'Blight' });
    renderManager([t]);
    await open(/Blight/);
    await userEvent.click(screen.getByRole('button', { name: /add portent/i }));
    expect(appliedTo(t).portents).toEqual([{ id: expect.any(String), text: '', done: false }]);
  });

  it('stops at ten portents', async () => {
    const portents = Array.from({ length: 10 }, (_, i) => ({ id: `p${i}`, text: `P${i}`, done: false }));
    renderManager([threat('a', { name: 'Blight', portents })]);
    await open(/Blight/);
    expect(screen.getByRole('button', { name: /add portent/i })).toBeDisabled();
  });

  it('ticks a portent', async () => {
    const t = threat('a', { name: 'Blight', portents: [{ id: 'p1', text: 'Crops fail', done: false }] });
    renderManager([t]);
    await open(/Blight/);
    await userEvent.click(screen.getByRole('checkbox', { name: /portent 1 happened/i }));
    expect(appliedTo(t).portents).toEqual([{ id: 'p1', text: 'Crops fail', done: true }]);
  });

  it('edits portent text by id', async () => {
    const t = threat('a', {
      name: 'Blight',
      portents: [
        { id: 'p1', text: 'Crops fail', done: false },
        { id: 'p2', text: '', done: false },
      ],
    });
    renderManager([t]);
    await open(/Blight/);
    await userEvent.type(screen.getByRole('textbox', { name: /^portent 2$/i }), 'Cattle sicken');
    await userEvent.tab();
    await waitFor(() => expect(onUpdate).toHaveBeenCalled());
    expect(appliedTo(t).portents).toEqual([
      { id: 'p1', text: 'Crops fail', done: false },
      { id: 'p2', text: 'Cattle sicken', done: false },
    ]);
  });

  it('removes a portent by id', async () => {
    const t = threat('a', {
      name: 'Blight',
      portents: [
        { id: 'p1', text: 'Crops fail', done: false },
        { id: 'p2', text: 'Cattle sicken', done: false },
      ],
    });
    renderManager([t]);
    await open(/Blight/);
    await userEvent.click(screen.getByRole('button', { name: /remove portent 1/i }));
    expect(appliedTo(t).portents).toEqual([{ id: 'p2', text: 'Cattle sicken', done: false }]);
  });

  it('crosses a threat off and restores it', async () => {
    const t = threat('a', { name: 'Blight' });
    const { rerender } = renderManager([t]);
    await open(/Blight/);
    await userEvent.click(screen.getByRole('button', { name: /cross off/i }));
    const crossed = appliedTo(t);
    expect(crossed.crossedOff).toBe(true);

    rerender(<ThreatManager threats={[crossed]} onAdd={onAdd} onUpdate={onUpdate} onRemove={onRemove} />);
    await userEvent.click(screen.getByRole('button', { name: /crossed off/i }));
    await open(/Blight/);
    await userEvent.click(screen.getByRole('button', { name: /restore/i }));
    expect(appliedTo(crossed).crossedOff).toBe(false);
  });
});

describe('ThreatManager remove', () => {
  it('removes the threat by id and offers Undo, which adds the same threat back', async () => {
    const t = threat('a', { name: 'Blight', instinct: 'to spread' });
    renderManager([t]);
    await open(/Blight/);
    await userEvent.click(screen.getByRole('button', { name: /remove blight/i }));

    expect(onRemove).toHaveBeenCalledWith('a');
    expect(addToastSpy).toHaveBeenLastCalledWith('Removed Blight', 'info', true, expect.objectContaining({ label: 'Undo' }));

    await act(async () => {
      addToastSpy.mock.lastCall![3].onPress();
    });
    expect(onAdd).toHaveBeenCalledWith(t);
  });
});
