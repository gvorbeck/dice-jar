import { useTitle } from '@dice-jar/browser';

export const useSiteTitle = (title?: string) =>
  useTitle(title ? `${title} · Corpseroll` : 'Corpseroll · Character builder and party tracker');
