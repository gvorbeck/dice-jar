import { useRecords } from '@dice-jar/app';

/** The prosperity of the steading, which the GM sets. Supplies and gear depend on it. */
export const useProsperity = () => Number(useRecords('steading')?.[0]?.data['steading']?.prosperity ?? 0);
