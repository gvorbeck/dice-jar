// @vitest-environment jsdom
import '@/utils'; // first: validation/rules and utils import each other, and this order is the one that loads
import { describe, it, expect, vi } from 'vitest';
import { renderHook, act, fireEvent, screen } from '@testing-library/react';
import { createMockCharacter, ToastWrapper } from '@/test/helpers';
import type { ScrollCreationProject } from '@/types';
import { useScrollActions } from './useScrollActions';

const project = (id: string, spellName: string): ScrollCreationProject => ({
  id,
  spellName,
  spellLevel: 1,
  startDate: '2026-01-01T00:00:00.000Z',
  daysRequired: 3,
  daysCompleted: 0,
  costTotal: 100,
  costPaid: 0,
  status: 'in-progress',
});
const a = project('a', 'Sleep');
const b = project('b', 'Shield');
const c = project('c', 'Light');

const setup = (projects: ScrollCreationProject[]) => {
  const onCharacterChange = vi.fn();
  const character = createMockCharacter({ scrollCreation: { projects, totalScrollsCreated: 4 } });
  const props = (ch: typeof character) => ({
    character: ch,
    onCharacterChange,
    scrollCreationBonuses: null,
    calculateScrollCost: (level: number) => level * 100,
    calculateScrollTime: (level: number) => level * 7,
  });
  const { result, rerender } = renderHook(({ ch }) => useScrollActions(props(ch)), {
    wrapper: ToastWrapper,
    initialProps: { ch: character },
  });
  const saved = () =>
    onCharacterChange.mock.lastCall![0].scrollCreation as { projects: ScrollCreationProject[]; totalScrollsCreated?: number };
  const listen = (next: ScrollCreationProject[]) =>
    rerender({ ch: { ...character, scrollCreation: { projects: next, totalScrollsCreated: 4 } } });
  const undo = () => act(() => void fireEvent.click(screen.getByRole('button', { name: 'Undo' })));
  return { result, saved, listen, undo, onCharacterChange };
};

describe('createProject', () => {
  it('adds an in-progress project with its cost and time, trimming the text', () => {
    const { result, saved } = setup([a]);
    act(() => result.current.createProject({ spellName: '  Fireball ', spellLevel: 3, notes: ' for the cave ' }));
    const added = saved().projects.at(-1)!;
    expect(added).toMatchObject({
      spellName: 'Fireball',
      spellLevel: 3,
      daysRequired: 21,
      costTotal: 300,
      daysCompleted: 0,
      costPaid: 0,
      status: 'in-progress',
      notes: 'for the cave',
    });
    expect(saved().projects).toHaveLength(2);
  });

  it('leaves out empty notes, and ignores a blank spell name', () => {
    const { result, saved } = setup([]);
    act(() => result.current.createProject({ spellName: 'Light', spellLevel: 1, notes: '  ' }));
    expect(saved().projects[0]).not.toHaveProperty('notes');
    const before = saved();
    act(() => result.current.createProject({ spellName: '   ', spellLevel: 1, notes: '' }));
    expect(saved()).toBe(before);
  });
});

describe('updateProject and completeProject', () => {
  it('changes only the project asked for', () => {
    const { result, saved } = setup([a, b]);
    act(() => result.current.updateProject('b', { daysCompleted: 2 }));
    expect(saved().projects.map((p) => p.daysCompleted)).toEqual([0, 2]);
  });

  it('completing a project marks it done, counts the scroll, and adds the scroll to equipment', () => {
    const { result, saved, onCharacterChange } = setup([a, b]);
    act(() => result.current.completeProject(a));
    expect(saved().projects.map((p) => [p.id, p.status])).toEqual([['a', 'completed'], ['b', 'in-progress']]); // prettier-ignore
    expect(saved().totalScrollsCreated).toBe(5);
    const scroll = onCharacterChange.mock.lastCall![0].equipment.at(-1);
    expect(scroll).toMatchObject({ name: 'Scroll of Sleep', isScroll: true, scrollSpell: 'Sleep', amount: 1 });
  });
});

describe('deleteProject', () => {
  it('removes that project and keeps the count of scrolls made', () => {
    const { result, saved } = setup([a, b]);
    act(() => result.current.deleteProject('a'));
    expect(saved().projects.map((p) => p.id)).toEqual(['b']);
    expect(saved().totalScrollsCreated).toBe(4);
  });

  it('Undo puts the project back where it was, keeping one added since', () => {
    const { result, saved, listen, undo } = setup([a, b]);
    act(() => result.current.deleteProject('a'));

    listen([b, c]);
    undo();
    expect(saved().projects.map((p) => p.id)).toEqual(['a', 'b', 'c']);
    expect(saved().totalScrollsCreated).toBe(4);
  });

  it('ignores a project that is not there', () => {
    const { result } = setup([a]);
    act(() => result.current.deleteProject('zzz'));
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });
});
