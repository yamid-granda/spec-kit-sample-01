import { expect, test } from '@playwright/test';

function uniqueDescription(prefix: string): string {
  return `${prefix} ${Date.now()} ${Math.random().toString(36).slice(2, 8)}`;
}

test.describe('TODO delete flow', () => {
  test('confirms deletion from the dedicated delete page and persists removal', async ({
    page,
  }) => {
    const description = uniqueDescription('Delete me');
    const createResponse = await page.request.post('/api/v1/todos', {
      data: { description },
    });
    const created = (await createResponse.json()) as { id: string };

    await page.goto('/');
    const row = page.locator('tbody tr', { hasText: description });
    await row.getByRole('link', { name: /^delete/i }).click();
    await expect(page).toHaveURL(new RegExp(`/todos/${created.id}/delete\\?limit=10&offset=0$`));
    await expect(page.getByRole('heading', { name: 'Delete TODO' })).toBeVisible();
    await expect(page.getByText(description)).toBeVisible();

    await page.getByRole('button', { name: 'Delete TODO' }).click();
    await expect(page).toHaveURL('/?limit=10&offset=0');
    await expect(page.locator('tbody tr', { hasText: description })).toHaveCount(0);

    await page.reload();
    await expect(page.locator('tbody tr', { hasText: description })).toHaveCount(0);

    const fetched = await page.request.get(`/api/v1/todos/${created.id}`);
    expect(fetched.status()).toBe(404);
  });

  test('cancels deletion without removing the TODO', async ({ page }) => {
    const description = uniqueDescription('Keep me');
    const createResponse = await page.request.post('/api/v1/todos', {
      data: { description },
    });
    const created = (await createResponse.json()) as { id: string };

    await page.goto(`/todos/${created.id}/delete`);
    await expect(page.getByText(description)).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();

    await expect(page).toHaveURL('/');
    await expect(page.locator('tbody tr', { hasText: description })).toBeVisible();

    const fetched = await page.request.get(`/api/v1/todos/${created.id}`);
    expect(fetched.status()).toBe(200);
  });

  test('supports direct load and refresh of delete pages and not-found TODOs', async ({ page }) => {
    const description = uniqueDescription('Refresh delete');
    const createResponse = await page.request.post('/api/v1/todos', {
      data: { description },
    });
    const created = (await createResponse.json()) as { id: string };

    await page.goto(`/todos/${created.id}/delete`);
    await expect(page.getByText(description)).toBeVisible();
    await page.reload();
    await expect(page.getByText(description)).toBeVisible();

    await page.goto('/todos/00000000-0000-4000-8000-000000000000/delete');
    await expect(page.getByText('TODO not found')).toBeVisible();
  });
});
