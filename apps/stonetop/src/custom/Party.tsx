import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Button, GridList, GridListItem, useDragAndDrop } from 'react-aria-components';
import { ErrorNote } from '@dice-jar/browser';
import type { CardsProps } from '@dice-jar/app';
import { Icon } from '@/ui/Icon/Icon';

/** The characters on the Game page, in the order of the table: by drag, or with the two buttons of a row. */
export default function Party({ cards }: CardsProps) {
  const { gameId = '' } = useParams();
  const [said, setSaid] = useState('');
  const [failed, setFailed] = useState(false);
  // The order with the moves that are not on the page yet, so that two quick presses are two steps.
  const shown = cards.map((c) => c.id).join();
  const latest = useRef<string[]>([]);
  useEffect(() => void (latest.current = shown.split(',')), [shown]);
  const move = (id: string, to: (rest: string[], from: number) => number) => {
    const rest = latest.current.filter((x) => x !== id);
    const at = to(rest, latest.current.indexOf(id));
    if (at < 0 || at > rest.length) return;
    latest.current = [...rest.slice(0, at), id, ...rest.slice(at)];
    setFailed(false);
    const onFail = () => {
      latest.current = shown.split(',');
      setFailed(true);
    };
    const order = latest.current;
    void import('@/lib/gameV2').then((m) => m.reorderCharacters(gameId, order, onFail)).catch(onFail);
    setSaid(`${cards.find((c) => c.id === id)?.title} moved to position ${at + 1} of ${cards.length}.`);
  };
  const { dragAndDropHooks } = useDragAndDrop({
    getItems: (keys) => [...keys].map((key) => ({ 'text/plain': String(key) })),
    onReorder: ({ keys, target }) => {
      const [id] = keys;
      if (id !== undefined && id !== target.key)
        move(String(id), (rest) => rest.indexOf(String(target.key)) + Number(target.dropPosition === 'after'));
    },
  });
  const sorts = cards.length > 1;
  return (
    <>
      <GridList aria-label="Characters" className="party" items={cards} dragAndDropHooks={dragAndDropHooks}>
        {cards.map(({ id, title, card }, i) => (
          <GridListItem key={id} id={id} textValue={title} className="party__row">
            {sorts && (
              <Button slot="drag" className="party__grip" aria-label={`Move ${title}`}>
                <Icon name="grip" size="small" />
              </Button>
            )}
            {sorts && (
              <div className="party__moves">
                <Button aria-label={`Move ${title} up`} isDisabled={i === 0} onPress={() => move(id, (_, from) => from - 1)}>
                  <Icon name="chevron-up" size="small" />
                </Button>
                <Button
                  aria-label={`Move ${title} down`}
                  isDisabled={i === cards.length - 1}
                  onPress={() => move(id, (_, from) => from + 1)}
                >
                  <Icon name="chevron-down" size="small" />
                </Button>
              </div>
            )}
            <div className="card">{card}</div>
          </GridListItem>
        ))}
      </GridList>
      <output className="party__said">{said}</output>
      <ErrorNote>{failed && 'The new order was not saved. Try again.'}</ErrorNote>
    </>
  );
}
