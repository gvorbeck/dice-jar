import { RollDetail, useRolls } from '@dice-jar/app';

/** The newest rolls of the whole table, under the player's own dice. */
export function TableRolls() {
  const rolls = useRolls()?.slice(0, 4);
  if (!rolls?.length) return null;
  return (
    <>
      <h3>At the table, newest first</h3>
      <ol className="log">
        {rolls.map((r) => (
          <li key={r.id} className="log__line">
            <span className="log__who">{r.characterName || 'Unnamed'}</span> <span className="log__label">{r.label}</span>{' '}
            <b className="log__total">{r.total}</b>{' '}
            <span className="log__detail">
              <RollDetail text={r.detail} />
            </span>
          </li>
        ))}
      </ol>
    </>
  );
}
