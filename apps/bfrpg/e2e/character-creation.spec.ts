import { test, expect, rollHigh } from './fixtures';

test.describe('Character Creation Workflow', () => {
  test('can roll ability scores', async ({ page }) => {
    // Navigate directly to character generator
    await page.goto('/new-character');

    // Should see the character creation page with ability scores step
    await expect(page.getByRole('heading', { name: 'Roll Ability Scores' })).toBeVisible();

    // Step 1: Roll ability scores
    const rollButton = page.getByRole('button', { name: 'Roll All Abilities' });
    await expect(rollButton).toBeVisible();
    await rollButton.click();

    // Verify ability scores section appears after rolling
    await expect(page.getByRole('heading', { name: 'Ability Scores', exact: true })).toBeVisible();

    // Should see some ability score content (numbers) - check for any numeric content
    await expect(page.locator('[id*="ability-"]')).toBeVisible();
  });

  test('creates basic human fighter character', async ({ page }) => {
    // Navigate directly to character generator
    await page.goto('/new-character');

    // Step 1: Roll ability scores
    await expect(page.getByRole('heading', { name: 'Roll Ability Scores' })).toBeVisible();

    await rollHigh(page);
    const rollButton = page.getByRole('button', { name: 'Roll All Abilities' });
    await rollButton.click();

    // Wait for ability scores to be rolled and Next button to be enabled
    await expect(page.getByRole('heading', { name: 'Ability Scores', exact: true })).toBeVisible();

    // Click Next to go to Race step
    const nextButton = page.getByRole('button', { name: /next/i });
    await expect(nextButton).toBeEnabled();
    await nextButton.click();

    // Step 2: Select Human race
    await expect(page.getByRole('heading', { name: 'Choose Your Race' })).toBeVisible();

    // Find the race dropdown and select Human
    const raceSelect = page.getByLabel('Race*');
    await expect(raceSelect).toBeVisible();
    await raceSelect.selectOption('human');

    // Continue to next step
    await nextButton.click();

    // Step 3: Select Fighter class
    await expect(page.getByRole('heading', { name: 'Choose Your Class' })).toBeVisible();

    // Find the class dropdown and select Fighter
    const classSelect = page.getByLabel('Class*');
    await expect(classSelect).toBeVisible();
    await classSelect.selectOption('fighter');

    // Continue to next step
    await nextButton.click();

    // Step 4: Hit Points - need to roll
    await expect(page.locator('#step-content-heading').filter({ hasText: 'Hit Points' })).toBeVisible();

    // Roll hit points
    const rollHpButton = page.getByRole('button', { name: /roll.*d8/i });
    await expect(rollHpButton).toBeVisible();
    await rollHpButton.click();

    // Continue to next step
    await nextButton.click();

    // Step 5: Equipment - skip for now
    await expect(page.locator('#step-content-heading').filter({ hasText: 'Equipment' })).toBeVisible();

    // Up and Down on a tab do not move to another step.
    const packs = page.getByRole('tab', { name: 'Equipment Packs' });
    await packs.press('ArrowDown');
    await packs.press('ArrowUp');
    await expect(page.locator('#step-content-heading').filter({ hasText: 'Equipment' })).toBeVisible();

    // Continue to final step (equipment step allows skipping)
    await nextButton.click();

    // Step 6: Review and Name
    await expect(page.getByRole('heading', { name: 'Review & Finalize' })).toBeVisible();

    // Enter character name
    const nameInput = page.getByLabel(/character name/i);
    await expect(nameInput).toBeVisible();
    // The name rule limits the length. The field does not cut a name short by its own count.
    await nameInput.fill('𠮷'.repeat(30));
    await expect(nameInput).toHaveValue('𠮷'.repeat(30));
    await nameInput.clear();
    // A name the rule refuses stays in the field, shows why, and cannot be saved.
    await nameInput.pressSequentially('Zo3');
    await expect(nameInput).toHaveValue('Zo3');
    await expect(page.getByRole('alert').filter({ hasText: 'Name must be' })).toBeVisible();
    await expect(page.getByRole('button', { name: /go to next step/i })).toBeDisabled();
    await nameInput.clear();
    await nameInput.pressSequentially('Zoë Test Fighter ');
    await expect(nameInput).toHaveValue('Zoë Test Fighter ');

    // Arrow keys in a field move the cursor, not the step.
    for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) await nameInput.press(key);
    await expect(page.getByRole('heading', { name: 'Review & Finalize' })).toBeVisible();
    // Arrow keys belong to the step list and the Previous and Next buttons only.
    await page.getByRole('button', { name: 'Clear input' }).press('ArrowUp');
    await expect(page.getByRole('heading', { name: 'Review & Finalize' })).toBeVisible();
    await page.getByRole('button', { name: /go to previous step/i }).press('ArrowLeft');
    await expect(page.locator('#step-content-heading').filter({ hasText: 'Equipment' })).toBeVisible();
    await page.getByRole('button', { name: /go to next step/i }).press('ArrowRight');
    // Alt+Left is the browser's Back key. Alt+Up stands in for it here, so that the browser stays on the page.
    await page.getByRole('button', { name: /go to previous step/i }).press('Alt+ArrowUp');
    await expect(page.getByRole('heading', { name: 'Review & Finalize' })).toBeVisible();

    // A move that disables the focused step button keeps the focus, so the arrow keys still work.
    const current = page.locator('.stepper__step[aria-current="step"]');
    await current.press('ArrowUp');
    await expect(current).toContainText('Equipment');
    await expect(current).toBeFocused();
    await current.press('ArrowDown');
    await expect(current).toContainText('Review');

    // Verify character data is shown in review - look for the complete summary
    await expect(page.getByText('Zoë Test Fighter - Human Fighter')).toBeVisible();

    // Complete saves the character and opens its sheet; a reload shows it was stored, not just held in the page
    await nextButton.click();
    await expect(page).toHaveURL(/\/u\/[^/]+\/c\/[^/]+$/);
    const sheet = page.getByRole('heading', { name: 'Zoë Test Fighter', exact: true });
    await expect(sheet).toBeVisible();
    await page.reload();
    await expect(sheet).toBeVisible();
    // The space typed after the last word is not saved. A role name hides it, so read the raw text.
    expect(await sheet.textContent()).toBe('Zoë Test Fighter');

    // A rename on the sheet follows the same name rule as creation.
    await sheet.getByRole('button').click();
    const rename = page.getByLabel('Edit character name');
    await rename.fill('𠮷'.repeat(30));
    await expect(rename).toHaveValue('𠮷'.repeat(30));
    await rename.fill('R2D2');
    await expect(rename).toHaveAccessibleDescription(/Name must be/);
    await expect(rename).toHaveAttribute('aria-invalid', 'true');
    await rename.press('Enter');
    await expect(sheet).toBeVisible();
    // The editor opens with the saved name, not with the refused text.
    await sheet.getByRole('button').click();
    await expect(rename).toHaveValue('Zoë Test Fighter');
    // The clear button empties the field. It does not save and close it.
    await rename.fill('Bran');
    await page.getByRole('button', { name: 'Clear input' }).click();
    await expect(rename).toHaveValue('');
    // Escape cancels also from the clear button.
    await rename.fill('Bran');
    await rename.press('Tab');
    await page.getByRole('button', { name: 'Clear input' }).press('Escape');
    await expect(sheet).toBeVisible();
  });

  test('handles character creation navigation', async ({ page }) => {
    await page.goto('/');

    // Test basic navigation and page structure
    await expect(page.getByRole('main')).toBeVisible();

    // Look for any character-related navigation
    const characterLink = page.getByText(/character/i).first();
    if (await characterLink.isVisible()) {
      await expect(characterLink).toBeVisible();
    }
  });

  test('displays character creation form elements', async ({ page }) => {
    // Navigate to character generator
    await page.goto('/new-character');

    // Should see the main character creation interface
    await expect(page.getByRole('heading', { name: 'Roll Ability Scores' })).toBeVisible();

    // Should see the Roll All Abilities button
    await expect(page.getByRole('button', { name: 'Roll All Abilities' })).toBeVisible();

    // Should see step navigation indicating this is character creation
    await expect(page.getByRole('heading', { name: 'Character Creation' })).toBeVisible();
  });
});

test('a class changed after the hit point roll clears the roll', async ({ page }) => {
  await page.goto('/new-character');
  await rollHigh(page);
  await page.getByRole('button', { name: 'Roll All Abilities' }).click();
  const next = page.getByRole('button', { name: /next/i });
  await next.click();
  await page.getByLabel('Race*').selectOption('human');
  await next.click();
  await page.getByLabel('Class*').selectOption('fighter');
  await next.click();
  await page.getByRole('button', { name: /roll.*d8/i }).click();
  await expect(next).toBeEnabled();

  await page.getByRole('button', { name: /previous|back/i }).click();
  await page.getByLabel('Class*').selectOption('cleric');
  await next.click();
  // A Cleric rolls d6 (Core Rules p. 7), and the d8 roll is gone.
  await expect(page.getByRole('button', { name: /roll.*d6/i })).toBeVisible();
  await expect(next).toBeDisabled();
});

test('one click on Next works right after the last score is typed', async ({ page }) => {
  await page.goto('/new-character');
  const boxes = page.getByRole('textbox');
  await expect(boxes).toHaveCount(6);
  for (const box of await boxes.all()) await box.fill('11');
  await page.getByRole('button', { name: /next/i }).click();
  await expect(page.getByLabel('Race*')).toBeVisible();
});
