import { adminDb } from '@dice-jar/admin';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

// Ask the database: the app's own cache holds a save that the server does not have yet.
const stored = (page: Page) => async () => {
  const [, user, id] = /\/u\/([^/]+)\/c\/([^/?#]+)/.exec(page.url())!;
  return (await adminDb('demo-bfrpg').doc(`users/${user}/characters/${id}`).get()).data();
};

test('XP typed with a thousands comma is saved whole', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /^View Thorin/ }).click();
  const xp = page.getByRole('textbox', { name: 'Experience Points' });
  await xp.fill('1,500');
  await xp.press('Enter');
  await expect(xp).toHaveValue('1500');
  await expect.poll(stored(page)).toMatchObject({ xp: 1500 });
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
  const roll = page.getByRole('button', { name: / Strength, roll ability check$/ });

  await edit.press('Enter');
  await box.fill('');
  await expect(box).toBeVisible();
  await box.pressSequentially('12');
  await box.press('Enter');
  await expect(roll).toHaveAccessibleName(/^STR 12 /);
  await expect(edit).toBeFocused();
  await expect(page.getByRole('status').filter({ hasText: 'Strength' })).toHaveCount(0);

  // Escape, and a box left empty, keep the score.
  await edit.click();
  await box.fill('18');
  await box.press('Escape');
  await edit.click();
  await box.fill('');
  await box.press('Tab');
  await expect(roll).toHaveAccessibleName(/^STR 12 /);

  await expect.poll(stored(page)).toMatchObject({ abilities: { strength: { value: 12 } } });
  await page.reload();
  await expect(roll).toHaveAccessibleName(/^STR 12 /);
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
  await expect(page.getByRole('button', { name: /^STR 2 / })).toBeVisible();
});

test('a custom class with no spells gets its first one from "Create Custom"', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    const load = (path: string) => import(/* @vite-ignore */ path);
    const { auth } = (await load('/src/lib/firebase.ts')) as typeof import('../src/lib/firebase');
    const { saveCharacter } = (await load('/src/services/index.ts')) as typeof import('../src/services');
    const { getAllSampleCharacters } = (await load('/src/data/sampleCharacters.ts')) as typeof import('../src/data/sampleCharacters');
    const sample = getAllSampleCharacters()[0]!;
    await auth.authStateReady();
    await saveCharacter(auth.currentUser!.uid, { ...sample, name: 'Hazel Witch', class: 'Witch', spells: [], cantrips: [] });
  });
  await page.reload();
  await page.getByRole('link', { name: 'View Hazel Witch' }).click();

  await page.getByRole('button', { name: 'Create custom spell' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Spell Name').fill('Ward of Ash');
  await dialog.getByLabel('Range').fill('Touch');
  await dialog.getByLabel('Duration').fill('1 turn');
  await dialog.getByLabel('Description').fill('A ward.');
  await dialog.getByText('Magic-User', { exact: true }).click();
  await dialog.getByRole('button', { name: /Create Spell|Add Spell/ }).click();
  await expect(dialog).toBeHidden();

  await page.reload();
  await expect(page.getByText('Ward of Ash').first()).toBeVisible();
});

// A level 2 Cleric has one first level slot, and an elf rolls no die larger than d6 (Core Rules pp. 5 and 7).
test('a custom Cleric spell is prepared, and the level-up window names the die of an elf', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    const load = (path: string) => import(/* @vite-ignore */ path);
    const { auth } = (await load('/src/lib/firebase.ts')) as typeof import('../src/lib/firebase');
    const { saveCharacter } = (await load('/src/services/index.ts')) as typeof import('../src/services');
    const { getAllSampleCharacters } = (await load('/src/data/sampleCharacters.ts')) as typeof import('../src/data/sampleCharacters');
    const sample = getAllSampleCharacters()[0]!;
    await auth.authStateReady();
    const uid = auth.currentUser!.uid;
    const ward = { name: 'Ward of Ash', range: 'Touch', duration: '1 turn', description: 'A ward.', level: { cleric: 1 } };
    const base = { ...sample, level: 2, xp: 100000, cantrips: [] };
    await saveCharacter(uid, { ...base, name: 'Mara Cleric', class: 'cleric', race: 'human', spells: [ward as never] });
    await saveCharacter(uid, { ...base, name: 'Elin Elf', class: 'fighter', race: 'elf', spells: [] });
  });
  await page.reload();

  await page.getByRole('link', { name: 'View Mara Cleric' }).click();
  const slot = page.getByRole('combobox').filter({ hasText: 'Ward of Ash' });
  const saved = page.getByText('Character "Mara Cleric" updated.').first();
  await slot.selectOption('Ward of Ash');
  await expect(saved).toBeVisible(); // a reload before this can drop the write
  await page.reload();
  await expect(slot).toHaveValue('Ward of Ash');

  const own = page.getByRole('region', { name: /^Custom Spells/ });
  await own.getByRole('button', { name: /^Ward of Ash/i }).click();
  await own.getByRole('button', { name: 'Remove Ward of Ash' }).click();
  await expect(own).toHaveCount(0);
  await expect(saved).toBeVisible();
  await page.reload();
  await expect(slot).toHaveValue('Ward of Ash');
  await expect(own).toHaveCount(0);

  await page.goto('/');
  await page.getByRole('link', { name: 'View Elin Elf' }).click();
  await page.getByRole('button', { name: /level up/i }).click();
  await expect(page.getByRole('dialog').getByText('Roll (1d6):')).toBeVisible();
});

test('a large profile picture is shrunk to fit in the character', async ({ page }) => {
  await page.goto('/');
  const size = await page.evaluate(async () => {
    const load = (path: string) => import(/* @vite-ignore */ path);
    const { shrinkImage } = (await load('/src/utils/image.ts')) as typeof import('../src/utils/image');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1500;
    const image = canvas.getContext('2d')!.createImageData(1500, 1500);
    // Noise does not compress.
    for (let i = 0; i < image.data.length; i++) image.data[i] = Math.random() * 256;
    canvas.getContext('2d')!.putImageData(image, 0, 0);
    const big = await new Promise<Blob>((done) => canvas.toBlob((blob) => done(blob!), 'image/png'));
    return { before: big.size, after: (await shrinkImage(big)).length };
  });
  expect(size.before).toBeGreaterThan(1_048_576);
  expect(size.after).toBeLessThan(200_000);
});

test('a spell list opens for the first time without a connection', async ({ page }) => {
  await page.goto('/');
  const list = page.waitForResponse(/spells\.json/);
  await page.getByRole('link', { name: /^View Elara/ }).click();
  await (await list).finished();
  await expect(page.getByRole('button', { name: 'Add Spell' })).toBeVisible();
  await page.context().setOffline(true);
  await page.getByRole('button', { name: 'Add Spell' }).click();
  await expect(page.getByRole('dialog').getByRole('option', { name: 'Charm Person' })).toBeAttached();
});

test('a rename by keyboard keeps focus on the name, and a long name stays on the screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  await page.getByRole('link', { name: /^View Thorin/ }).click();
  const heading = page.getByRole('heading', { level: 1 });
  const name = heading.getByRole('button');
  const long = 'Thorin'.repeat(8);
  await name.press('Enter');
  await page.getByRole('textbox', { name: /name/i }).fill(long);
  await page.keyboard.press('Enter');
  await expect(name).toHaveText(long);
  await expect(name).toBeFocused();
  const box = (await name.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(360);
});

test('the game name looks clickable', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Games' }).click();
  await page.getByRole('link', { name: /Ruins of the Ancient Temple/ }).click();
  await expect(page.getByRole('heading', { level: 1 }).getByRole('button')).toHaveCSS('cursor', 'pointer');
});

test('Sign In without a connection says so and keeps the page', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 }); // the phone header hides Sign In in a menu
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign Out' }).click();
  const signIn = page.getByRole('button', { name: 'Sign In' }).first();
  await expect(signIn).toBeVisible();
  await page.context().setOffline(true);
  await signIn.click();
  await expect(page.getByRole('group', { name: 'Notification' }).filter({ hasText: 'Sign in did not load' })).toBeInViewport();
  await expect(page.getByRole('banner')).toBeVisible();
});

test('the buttons of a section go below its title on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  await page.getByRole('link', { name: /^View Thorin/ }).click();
  const title = await page.getByRole('heading', { name: 'Equipment', exact: true }).boundingBox();
  const button = await page.getByRole('button', { name: 'Add Equipment' }).boundingBox();
  expect(button!.y).toBeGreaterThan(title!.y + title!.height);
});
