import type { MoveDefinition } from '@/model';

// Returns the fully-formed, still-unmet lock reasons for a move (empty array = unlocked). Either a
// single "Conflicts with …" reason, or a single "Requires …" reason listing the unmet prerequisites.
export const getLockReason = (
  move: MoveDefinition,
  typeMoves: MoveDefinition[],
  level: number,
  selected: Record<string, boolean>,
): string[] => {
  if (level <= 1 && move.excludes !== undefined) {
    for (const exId of move.excludes) {
      const exMove = typeMoves.find((m) => m.id === exId);
      if (exMove && selected[exId]) {
        return [`Conflicts with ${exMove.name}`];
      }
    }
  }
  const parts: string[] = [];
  if (move.requiresLevel !== undefined && level < move.requiresLevel) {
    parts.push(`Level ${move.requiresLevel}+`);
  }
  if (move.requires !== undefined) {
    for (const reqId of move.requires) {
      const reqMove = typeMoves.find((m) => m.id === reqId);
      if (reqMove && !(reqMove.startingMove || selected[reqId])) {
        parts.push(reqMove.name);
      }
    }
  }
  const any = typeMoves.filter((m) => move.requiresAny?.includes(m.id));
  if (any.length > 0 && !any.some((m) => m.startingMove || selected[m.id])) {
    parts.push(any.map((m) => m.name).join(' or '));
  }
  if (parts.length === 0) return [];
  return [`Requires ${parts.join(' and ')}`];
};
