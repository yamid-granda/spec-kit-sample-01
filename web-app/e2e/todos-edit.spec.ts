import { expect, test } from '@playwright/test';

function uniqueDescription(prefix: string): string {
  return `${prefix} ${Date.now()} ${Math.random().toString(36).slice(2, 8)}`;
}

test.describe('TODO edit flow', () => {
  test('prefills and saves an updated description from the dedicated edit page', async ({
    page,
  }) => {
    const original = uniqueDescription('Buy milk');
    const updated = uniqueDescription('Buy oat milk');
    const createResponse = await page.request.post('/api/v1/todos', {
      data: { description: original },
    });
    const created = (await createResponse.json()) as {
      id: string;
      createdAt: string;
      updatedAt: string;
    };

    await page.goto('/');
    const row = page.locator('tbody tr', { hasText: original });
    await row.getByRole('link', { name: /^edit/i }).click();
    await expect(page).toHaveURL(new RegExp(`/todos/${created.id}/edit\\?limit=10&offset=0$`));

    const input = page.getByLabel('Description');
    await expect(input).toHaveValue(original);

    await input.fill(updated);
    await page.getByRole('button', { name: 'Save' }).click();

    await expect(page).toHaveURL('/?limit=10&offset=0');
    await expect(page.locator('tbody tr', { hasText: updated })).toBeVisible();

    const fetched = await page.request.get(`/api/v1/todos/${created.id}`);
    const updatedTodo = (await fetched.json()) as {
      description: string;
      createdAt: string;
      updatedAt: string;
    };
    expect(updatedTodo.description).toBe(updated);
    expect(updatedTodo.createdAt).toBe(created.createdAt);
    expect(new Date(updatedTodo.updatedAt).getTime()).toBeGreaterThanOrEqual(
      new Date(created.updatedAt).getTime(),
    );
  });

  test('cancels without saving and rejects empty updates', async ({ page }) => {
    const original = uniqueDescription('Keep original');
    const createResponse = await page.request.post('/api/v1/todos', {
      data: { description: original },
    });
    const created = (await createResponse.json()) as { id: string };

    await page.goto(`/todos/${created.id}/edit`);
    await page.getByLabel('Description').fill('Changed but cancelled');
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page).toHaveURL('/');

    const fetched = await page.request.get(`/api/v1/todos/${created.id}`);
    expect(((await fetched.json()) as { description: string }).description).toBe(original);

    await page.goto(`/todos/${created.id}/edit`);
    await page.getByLabel('Description').fill('   ');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Description is required')).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/todos/${created.id}/edit$`));
  });

  test('supports direct load and refresh of edit pages and not-found TODOs', async ({ page }) => {
    const description = uniqueDescription('Refresh edit');
    const createResponse = await page.request.post('/api/v1/todos', {
      data: { description },
    });
    const created = (await createResponse.json()) as { id: string };

    await page.goto(`/todos/${created.id}/edit`);
    await expect(page.getByLabel('Description')).toHaveValue(description);
    await page.reload();
    await expect(page.getByLabel('Description')).toHaveValue(description);

    await page.goto('/todos/00000000-0000-4000-8000-000000000000/edit');
    await expect(page.getByText('TODO not found')).toBeVisible();
  });
});
