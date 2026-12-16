import { expect, test } from '@playwright/test';

function uniqueDescription(prefix: string): string {
  return `${prefix} ${Date.now()} ${Math.random().toString(36).slice(2, 8)}`;
}

test.describe('TODO add and view flows', () => {
  test('adds a TODO, shows list actions, and navigates to the view page within the SPA', async ({
    page,
  }) => {
    const description = uniqueDescription('Buy milk');
    await page.goto('/');

    await page.getByLabel('New TODO').fill(description);
    await page.getByRole('button', { name: 'Add TODO' }).click();

    const row = page.locator('tbody tr', { hasText: description });
    await expect(row).toBeVisible();

    const actions = row.locator('td').last();
    await expect(actions.getByRole('link')).toHaveCount(3);
    await expect(actions.getByRole('link', { name: /^view/i })).toBeVisible();
    await expect(actions.getByRole('link', { name: /^edit/i })).toBeVisible();
    await expect(actions.getByRole('link', { name: /^delete/i })).toBeVisible();

    await page.evaluate(() => {
      (window as unknown as { __spaMarker?: string }).__spaMarker = 'alive';
    });

    await actions.getByRole('link', { name: /^view/i }).click();
    await expect(page).toHaveURL(/\/todos\/[0-9a-f-]+\?limit=10&offset=0$/);
    await expect(page.getByRole('heading', { name: 'TODO details' })).toBeVisible();
    await expect(page.getByText(description)).toBeVisible();
    await expect(page.getByText('Created')).toBeVisible();
    await expect(page.getByText('Updated')).toBeVisible();

    const marker = await page.evaluate(
      () => (window as unknown as { __spaMarker?: string }).__spaMarker,
    );
    expect(marker).toBe('alive');

    await page.getByRole('link', { name: 'Back to TODO list' }).click();
    await expect(page).toHaveURL('/?limit=10&offset=0');
    await expect(page.locator('tbody tr', { hasText: description })).toBeVisible();
  });

  test('rejects empty descriptions and keeps persisted TODOs after refresh', async ({ page }) => {
    const description = uniqueDescription('Persisted');
    await page.goto('/');

    await page.getByLabel('New TODO').fill('   ');
    await page.getByRole('button', { name: 'Add TODO' }).click();
    await expect(page.getByText('Description is required')).toBeVisible();

    await page.getByLabel('New TODO').fill(description);
    await page.getByRole('button', { name: 'Add TODO' }).click();
    await expect(page.locator('tbody tr', { hasText: description })).toBeVisible();

    await page.reload();
    await expect(page.locator('tbody tr', { hasText: description })).toBeVisible();
  });

  test('supports direct load and refresh of view pages and not-found TODOs', async ({ page }) => {
    const description = uniqueDescription('Direct view');
    const createResponse = await page.request.post('/api/v1/todos', {
      data: { description },
    });
    expect(createResponse.status()).toBe(201);
    const created = (await createResponse.json()) as { id: string };

    await page.goto(`/todos/${created.id}`);
    await expect(page.getByText(description)).toBeVisible();
    await page.reload();
    await expect(page.getByText(description)).toBeVisible();

    await page.goto('/todos/00000000-0000-4000-8000-000000000000');
    await expect(page.getByText('TODO not found')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Back to TODO list' })).toBeVisible();
  });
});
