import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Button, GridList, GridListItem, useDragAndDrop } from 'react-aria-components';
import { EmptyState, ErrorNote } from '@dice-jar/browser';
import { useRecords } from '@dice-jar/app';
import { PLAYBOOKS } from '@/lib/constants';

const nameOf = (data: Record<string, unknown>) =>
  String(data['name'] ?? '').trim() || (PLAYBOOKS.find((p) => p.value === data['playbook'])?.label ?? 'Unnamed');

/** The order of the characters on the Game page: by drag, or with the two buttons of a row. */
export default function PartyOrder() {
  const { gameId = '' } = useParams();
  const party = (useRecords('c') ?? []).map(({ id, data }) => ({ id, name: nameOf(data) }));
  const [said, setSaid] = useState('');
  const [failed, setFailed] = useState(false);
  const move = (id: string, to: (rest: string[]) => number) => {
    const rest = party.map((c) => c.id).filter((x) => x !== id);
    const at = to(rest);
    if (at < 0 || at > rest.length) return;
    setFailed(false);
    const onFail = () => setFailed(true);
    void import('@/lib/gameV2')
      .then((m) => m.reorderCharacters(gameId, [...rest.slice(0, at), id, ...rest.slice(at)], onFail))
      .catch(onFail);
    setSaid(`${party.find((c) => c.id === id)?.name} moved to position ${at + 1} of ${party.length}.`);
  };
  const { dragAndDropHooks } = useDragAndDrop({
    getItems: (keys) => [...keys].map((key) => ({ 'text/plain': String(key) })),
    onReorder: ({ keys, target }) => {
      const [id] = keys;
      if (id !== undefined && id !== target.key)
        move(String(id), (rest) => rest.indexOf(String(target.key)) + Number(target.dropPosition === 'after'));
    },
  });
  if (party.length < 2) return <EmptyState>The order starts with the second character.</EmptyState>;
  return (
    <>
      <GridList aria-label="Order of the party" className="party-order" items={party} dragAndDropHooks={dragAndDropHooks}>
        {party.map(({ id, name }, i) => (
          <GridListItem key={id} id={id} textValue={name} className="party-order__item">
            <Button slot="drag" className="party-order__grip">
              ⠿
            </Button>
            <span>{name}</span>
            <Button aria-label={`Move ${name} up`} isDisabled={i === 0} onPress={() => move(id, () => i - 1)}>
              ↑
            </Button>
            <Button aria-label={`Move ${name} down`} isDisabled={i === party.length - 1} onPress={() => move(id, () => i + 1)}>
              ↓
            </Button>
          </GridListItem>
        ))}
      </GridList>
      <output className="party-order__said">{said}</output>
      <ErrorNote>{failed && 'The new order was not saved. Try again.'}</ErrorNote>
    </>
  );
}
