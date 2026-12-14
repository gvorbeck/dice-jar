// The GM playbook's Threats tab: write a threat up, edit it, move it, cross it off and remove it, and the backup holds it.
import { expect, test } from '@playwright/test';
import { adminDb } from '@dice-jar/admin';
import { backupGames } from '../scripts/backupCore.ts';
import { createGame } from './helpers';

type Stored = {
  id: string;
  name: string;
  tracker: string;
  instinct?: string;
  crossedOff?: boolean;
  portents?: { text: string; done: boolean }[];
};

const serverThreats = async (gameId: string) =>
  (await adminDb('demo-stonetop').collection(`games/${gameId}/threats`).orderBy('order').get()).docs.map(
    (d) => ({ id: d.id, ...d.data() }) as Stored,
  );

test('a GM writes up a threat, keeps it up to date and crosses it off', async ({ page }) => {
  const id = await createGame(page);
  await page.goto(`/game/${id}/gm#threats`);
  await expect(page.getByText('No threats yet')).toBeVisible();

  await page.getByRole('button', { name: 'Add threat' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: /^Name/ }).fill('The Blight');
  await dialog.getByLabel('Type').selectOption('affliction');
  await dialog.getByLabel('Tracker').selectOption('homefront');
  await dialog.getByRole('button', { name: 'Save threat' }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(async () => (await serverThreats(id)).map((t) => t.name)).toEqual(['The Blight']);

  const card = page.getByRole('button', { name: /The Blight/ });
  await expect(page.getByRole('region', { name: 'Homefront' }).getByText('The Blight')).toBeVisible();
  await card.click();
  await page.getByRole('textbox', { name: 'Instinct' }).fill('to spread');
  await page.getByRole('button', { name: 'Add portent' }).click();
  await page.getByRole('textbox', { name: 'Portent 1' }).fill('Crops fail');
  await page.getByRole('textbox', { name: 'Portent 1' }).blur();
  await page.locator('label.checkbox-label', { has: page.getByLabel('Portent 1 happened') }).click();
  await expect
    .poll(async () => (await serverThreats(id))[0])
    .toMatchObject({ instinct: 'to spread', portents: [{ text: 'Crops fail', done: true }] });

  // The backup holds the threat as part of the one document it was.
  const backup = (await backupGames(adminDb('demo-stonetop'), { only: [id] }))[id]!;
  expect(backup['threatList']).toEqual([expect.objectContaining({ name: 'The Blight', instinct: 'to spread' })]);

  await page.getByLabel('Tracker').selectOption('distant');
  await expect(page.getByRole('region', { name: 'Distant' }).getByText('The Blight')).toBeVisible();

  await page.reload();
  await expect(page.getByRole('region', { name: 'Distant' }).getByText('The Blight')).toBeVisible();
  await card.click();
  await expect(page.getByRole('textbox', { name: 'Portent 1' })).toHaveValue('Crops fail');

  await page.getByRole('button', { name: 'Cross off' }).click();
  await expect.poll(async () => (await serverThreats(id))[0]?.crossedOff).toBe(true);
  await expect(page.getByRole('button', { name: /Crossed off \(1\)/ })).toBeVisible();
});

test('removing a threat can be undone', async ({ page }) => {
  const id = await createGame(page);
  await page.goto(`/game/${id}/gm#threats`);
  await page.getByRole('button', { name: 'Add threat' }).click();
  await page.getByRole('dialog').getByRole('textbox', { name: /^Name/ }).fill('Wolves');
  await page.getByRole('dialog').getByRole('button', { name: 'Save threat' }).click();
  await expect.poll(async () => (await serverThreats(id)).length).toBe(1);

  await page.getByRole('button', { name: /Wolves/ }).click();
  await page.getByRole('button', { name: 'Remove Wolves' }).click();
  await expect.poll(async () => (await serverThreats(id)).length).toBe(0);

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(async () => (await serverThreats(id)).map((t) => t.name)).toEqual(['Wolves']);
  await expect(page.getByRole('button', { name: /Wolves/ })).toBeVisible();
});
