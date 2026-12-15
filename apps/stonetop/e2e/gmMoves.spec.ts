// The GM playbook's Reference tab: a basic GM move opens to show its definition and an example.
import { expect, test } from '@playwright/test';
import { createGame } from './helpers';

test('a GM opens a basic move to read its definition and example', async ({ page }) => {
  const id = await createGame(page);
  await page.goto(`/game/${id}/gm`);

  const move = page.getByRole('button', { name: 'Reveal an unwelcome truth' });
  await expect(move).toHaveAttribute('aria-expanded', 'false');
  await move.click();
  await expect(move).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText(/Establish something as true/)).toBeVisible();
});
