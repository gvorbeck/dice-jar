import { gainsText } from './live';

/** What the end of a session did, for the whole table. */
export function sessionText(
  agents: { id: string; name: string }[],
  { gains, failed }: { gains: Record<string, [string, number][]>; failed: string[] },
): string {
  const lines = agents.flatMap(({ id, name }) => (gains[id]?.length ? [`${name}: ${gainsText(gains[id])}`] : []));
  const missed = agents.filter((a) => failed.includes(a.id)).map((a) => a.name);
  return [
    lines.length ? `Skills advanced. ${lines.join('; ')}.` : !missed.length && 'No agent had checked skills that could advance.',
    missed.length && `Could not save ${missed.join(', ')}. Check your connection and press again.`,
  ]
    .filter(Boolean)
    .join(' ');
}
