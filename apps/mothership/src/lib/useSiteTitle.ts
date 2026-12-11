import { useTitle } from '@dice-jar/browser';

export const useSiteTitle = (title?: string) =>
  useTitle(title ? `${title} · Flatline` : 'Flatline · Mothership character sheets and crew vitals');
