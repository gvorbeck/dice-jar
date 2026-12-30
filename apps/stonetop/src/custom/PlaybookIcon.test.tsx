import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { PLAYBOOKS } from '@/lib/constants';
import { PlaybookIcon } from './PlaybookIcon';

it.each(PLAYBOOKS.map((p) => p.value))('%s has a drawing in a file of its own, with the same shape', (playbook) => {
  const { container } = render(<PlaybookIcon playbook={playbook} />);
  const file = readFileSync(`src/custom/playbooks/${playbook}.svg`, 'utf8');
  expect(container.querySelector('use')?.getAttribute('href')).toMatch(new RegExp(`/${playbook}[^/]*[.]svg.*#icon$`));
  expect(file).toContain('id="icon"');
  expect(file).toContain(`viewBox="${container.querySelector('svg')?.getAttribute('viewBox')}"`);
});
