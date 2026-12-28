import { outcomeAttrs } from '@/rules/outcome';

/** A d% result in its colour: SUCCESS, FUMBLE… */
export const OutcomeText = ({ o }: { o: string }) => <span {...outcomeAttrs(o)}>{o.toUpperCase()}</span>;
