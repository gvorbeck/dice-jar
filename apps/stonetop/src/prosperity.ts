import { useGameDoc } from '@dice-jar/app';

/** The prosperity of the steading, which the GM sets. Supplies and gear depend on it. */
export const useProsperity = () => Number(useGameDoc()?.['steading']?.prosperity ?? 0);
