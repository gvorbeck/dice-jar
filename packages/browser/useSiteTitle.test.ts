// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useSiteTitle } from './useSiteTitle';

const SITE = { name: 'Flatline', sep: ' · ', home: 'Flatline · Character sheets' };

it('puts the site name after the page title, or shows the home title, and follows changes', () => {
  const { rerender } = renderHook(({ t }) => useSiteTitle(SITE, t), { initialProps: { t: 'Okafor' as string | undefined } });
  expect(document.title).toBe('Okafor · Flatline');
  rerender({ t: undefined });
  expect(document.title).toBe('Flatline · Character sheets');
});
