import { useRolls } from '@dice-jar/app';

/** The newest rolls of the whole table, under the player's own roll. */
export function TableRolls() {
  const rolls = useRolls()?.slice(0, 4);
  if (!rolls?.length) return null;
  return (
    <section className="table-rolls" aria-label="At the table, newest first">
      <h3 className="table-rolls__title">At the table, newest first</h3>
      <ol>
        {rolls.map((r) => (
          <li key={r.id}>
            {r.characterName || 'Unnamed'} · {r.label}: {r.detail} <b>{r.total}</b>
          </li>
        ))}
      </ol>
    </section>
  );
}
