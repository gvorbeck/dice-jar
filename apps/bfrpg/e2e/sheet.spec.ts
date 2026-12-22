import { expect, test } from './fixtures';

test('XP typed with a thousands comma is saved whole', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /^View Thorin/ }).click();
  const xp = page.getByRole('textbox', { name: 'Experience Points' });
  await xp.fill('1,500');
  await xp.press('Enter');
  await expect(xp).toHaveValue('1500');
  await page.reload();
  await expect(xp).toHaveValue('1500');
});

test('every spell picked in "Learn New Spells" is learned', async ({ page }) => {
  await page.goto('/');
  // A level 5 Magic-User has slots of levels 1 to 3, so three spells can be picked at once.
  await page.evaluate(async () => {
    const load = (path: string) => import(/* @vite-ignore */ path);
    const { auth } = (await load('/src/lib/firebase.ts')) as typeof import('../src/lib/firebase');
    const { saveCharacter } = (await load('/src/services/index.ts')) as typeof import('../src/services');
    const { getAllSampleCharacters } = (await load('/src/data/sampleCharacters.ts')) as typeof import('../src/data/sampleCharacters');
    const elara = getAllSampleCharacters().find((c) => c.class === 'magic-user')!;
    await auth.authStateReady();
    await saveCharacter(auth.currentUser!.uid, { ...elara, name: 'Vera Pages', level: 5, spells: [] });
  });
  await page.reload();
  await page.getByRole('link', { name: 'View Vera Pages' }).click();

  await page.getByRole('button', { name: 'Add Spell' }).click();
  const dialog = page.getByRole('dialog');
  const picked = ['Sleep', 'Invisibility', 'Fireball'];
  for (const [index, spell] of picked.entries()) await dialog.getByLabel(`Level ${index + 1} Spells`).selectOption(spell);
  await dialog.getByRole('button', { name: 'Learn Selected Spells' }).click();
  await expect(dialog).toBeHidden();

  await page.reload();
  for (const spell of picked) await expect(page.getByText(spell, { exact: true }).first()).toBeVisible();
});

test('an ability score is edited with its own button, by keyboard, without a roll', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /^View Thorin/ }).click();
  const edit = page.getByRole('button', { name: 'Edit Strength' });
  const box = page.getByRole('textbox', { name: 'Strength value' });
  const roll = page.getByRole('button', { name: /^Strength \(/ });

  await edit.press('Enter');
  await box.fill('');
  await expect(box).toBeVisible();
  await box.pressSequentially('12');
  await box.press('Enter');
  await expect(roll).toHaveAccessibleName(/^Strength \(12,/);
  await expect(edit).toBeFocused();
  await expect(page.getByRole('status').filter({ hasText: 'Strength' })).toHaveCount(0);

  // Escape, and a box left empty, keep the score.
  await edit.click();
  await box.fill('18');
  await box.press('Escape');
  await edit.click();
  await box.fill('');
  await box.press('Tab');
  await expect(roll).toHaveAccessibleName(/^Strength \(12,/);

  await page.reload();
  await expect(roll).toHaveAccessibleName(/^Strength \(12,/);
});

test('opening an ability score and leaving it changes nothing', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    const load = (path: string) => import(/* @vite-ignore */ path);
    const { auth } = (await load('/src/lib/firebase.ts')) as typeof import('../src/lib/firebase');
    const { saveCharacter } = (await load('/src/services/index.ts')) as typeof import('../src/services');
    const { getAllSampleCharacters } = (await load('/src/data/sampleCharacters.ts')) as typeof import('../src/data/sampleCharacters');
    const [first] = getAllSampleCharacters();
    await auth.authStateReady();
    const abilities = { ...first!.abilities, strength: { value: 2, modifier: -3 } };
    await saveCharacter(auth.currentUser!.uid, { ...first!, name: 'Low Score', abilities });
  });
  await page.reload();
  await page.getByRole('link', { name: 'View Low Score' }).click();
  await page.getByRole('button', { name: 'Edit Strength' }).click();
  await page.getByRole('textbox', { name: 'Strength value' }).press('Tab');
  await expect(page.getByRole('button', { name: /^Strength \(2,/ })).toBeVisible();
});
