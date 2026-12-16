import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

interface Todo {
  id: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

interface PaginatedTodos {
  items: Todo[];
  total: number;
  limit: number;
  offset: number;
}

function uniqueDescription(prefix: string, index: number): string {
  return `${prefix} ${String(index).padStart(2, '0')} ${Date.now()} ${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

async function deleteAllTodos(request: APIRequestContext): Promise<void> {
  for (;;) {
    const response = await request.get('/api/v1/todos?limit=100&offset=0');
    expect(response.status()).toBe(200);
    const page = (await response.json()) as PaginatedTodos;
    if (page.items.length === 0) {
      return;
    }
    await Promise.all(
      page.items.map(async (item) => {
        await request.delete(`/api/v1/todos/${item.id}`);
      }),
    );
  }
}

async function seedTodos(page: Page, count: number, prefix: string): Promise<Todo[]> {
  const created: Todo[] = [];
  for (let index = 0; index < count; index += 1) {
    const response = await page.request.post('/api/v1/todos', {
      data: { description: uniqueDescription(prefix, index) },
    });
    expect(response.status()).toBe(201);
    created.push((await response.json()) as Todo);
  }
  return created;
}

async function fetchPage(page: Page, limit: number, offset: number): Promise<PaginatedTodos> {
  const response = await page.request.get(`/api/v1/todos?limit=${limit}&offset=${offset}`);
  expect(response.status()).toBe(200);
  return (await response.json()) as PaginatedTodos;
}

async function expectRowsMatch(page: Page, items: Todo[]): Promise<void> {
  const rows = page.locator('[data-testid^="todo-list-row-"]');
  await expect(rows).toHaveCount(items.length);
  for (const [index, item] of items.entries()) {
    await expect(rows.nth(index)).toHaveAttribute('data-testid', `todo-list-row-${item.id}`);
  }
}

test.describe('TODO list shareable pagination URLs', () => {
  test.beforeEach(async ({ page }) => {
    await deleteAllTodos(page.request);
  });

  test.afterEach(async ({ page }) => {
    await deleteAllTodos(page.request);
  });

  test('opens a direct URL, reloads it, and reproduces it in a fresh session', async ({
    page,
    browser,
  }) => {
    await seedTodos(page, 13, 'Shared URL');
    const expected = await fetchPage(page, 5, 5);

    await page.goto('/?limit=5&offset=5');
    await expect(page).toHaveURL('/?limit=5&offset=5');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 2 of 3');
    await expect(page.getByTestId('todo-list-total')).toHaveText('Total: 13 TODOs');
    await expectRowsMatch(page, expected.items);

    await page.reload();
    await expect(page).toHaveURL('/?limit=5&offset=5');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 2 of 3');
    await expectRowsMatch(page, expected.items);

    const copiedUrl = page.url();
    const freshContext = await browser.newContext({
      viewport: test.info().project.use.viewport ?? { width: 1280, height: 720 },
    });
    try {
      const freshPage = await freshContext.newPage();
      await freshPage.goto(copiedUrl);
      await expect(freshPage).toHaveURL('/?limit=5&offset=5');
      await expect(freshPage.getByTestId('todo-list-page-status')).toHaveText('Page 2 of 3');
      await expect(freshPage.getByTestId('todo-list-total')).toHaveText('Total: 13 TODOs');
      await expectRowsMatch(freshPage, expected.items);
    } finally {
      await freshContext.close();
    }
  });

  test('canonicalizes URLs, normalizes invalid values, and preserves unrelated parameters', async ({
    page,
  }) => {
    await seedTodos(page, 25, 'Canonical URL');

    await page.goto('/?foo=bar');
    await expect(page).toHaveURL('/?foo=bar&limit=10&offset=0');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 1 of 3');

    await page.goto('/?limit=101&offset=10');
    await expect(page).toHaveURL('/?limit=10&offset=10');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 2 of 3');
    await expect(page.getByTestId('todo-list-total')).toHaveText('Total: 25 TODOs');

    await page.goto('/?limit=-1&offset=-5');
    await expect(page).toHaveURL('/?limit=10&offset=0');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 1 of 3');

    await page.goto('/?limit=010&offset=020');
    await expect(page).toHaveURL('/?limit=10&offset=20');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 3 of 3');

    await page.goto('/?limit=10&limit=20&offset=0');
    await expect(page).toHaveURL('/?limit=10&offset=0');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 1 of 3');
  });

  test('updates the URL on next/previous and restores pages on browser back/forward', async ({
    page,
  }) => {
    await seedTodos(page, 25, 'History');
    const page2 = await fetchPage(page, 10, 10);
    const page3 = await fetchPage(page, 10, 20);

    await page.goto('/');
    await expect(page).toHaveURL('/?limit=10&offset=0');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 1 of 3');

    const pageChangeStartedAt = Date.now();
    await page.getByTestId('pagination-next').click();
    await expect(page).toHaveURL('/?limit=10&offset=10');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 2 of 3');
    expect(Date.now() - pageChangeStartedAt).toBeLessThan(2000);
    await expectRowsMatch(page, page2.items);

    await page.getByTestId('pagination-next').click();
    await expect(page).toHaveURL('/?limit=10&offset=20');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 3 of 3');
    await expectRowsMatch(page, page3.items);

    await page.goBack();
    await expect(page).toHaveURL('/?limit=10&offset=10');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 2 of 3');
    await expectRowsMatch(page, page2.items);

    await page.goForward();
    await expect(page).toHaveURL('/?limit=10&offset=20');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 3 of 3');
    await expectRowsMatch(page, page3.items);
  });

  test('retains a custom limit and unrelated parameters across page navigation', async ({
    page,
  }) => {
    await seedTodos(page, 12, 'Custom limit');

    await page.goto('/?foo=bar&limit=5&offset=0');
    await expect(page).toHaveURL('/?foo=bar&limit=5&offset=0');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 1 of 3');

    await page.getByTestId('pagination-next').click();
    await expect(page).toHaveURL('/?foo=bar&limit=5&offset=5');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 2 of 3');

    await page.getByTestId('pagination-previous').click();
    await expect(page).toHaveURL('/?foo=bar&limit=5&offset=0');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 1 of 3');
  });

  test('normalization replaces the current history entry instead of adding one', async ({
    page,
  }) => {
    const [created] = await seedTodos(page, 1, 'History replace');

    await page.goto(`/todos/${created.id}`);
    await expect(page.getByText(created.description)).toBeVisible();
    await page.getByRole('link', { name: 'Back to TODO list' }).click();
    await expect(page).toHaveURL('/?limit=10&offset=0');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 1 of 1');

    await page.goBack();
    await expect(page).toHaveURL(`/todos/${created.id}`);
  });

  test('clamps out-of-range offsets and normalizes limit=0 and empty-list URLs', async ({
    page,
  }) => {
    await seedTodos(page, 25, 'Clamp URL');
    const lastPage = await fetchPage(page, 10, 20);

    await page.goto('/?limit=10&offset=999');
    await expect(page).toHaveURL('/?limit=10&offset=20');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 3 of 3');
    await expect(page.getByTestId('todo-list-total')).toHaveText('Total: 25 TODOs');
    await expectRowsMatch(page, lastPage.items);

    await page.goto('/?limit=0&offset=20');
    await expect(page).toHaveURL('/?limit=0&offset=0');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 1 of 1');
    await expect(page.getByTestId('todo-list-total')).toHaveText('Total: 25 TODOs');
    await expect(page.getByTestId('pagination-previous')).toBeDisabled();
    await expect(page.getByTestId('pagination-next')).toBeDisabled();

    await deleteAllTodos(page.request);
    await page.goto('/?limit=10&offset=999');
    await expect(page).toHaveURL('/?limit=10&offset=0');
    await expect(page.getByTestId('todo-list-empty')).toBeVisible();
    await expect(page.getByTestId('todo-list-total')).toHaveText('Total: 0 TODOs');
    await expect(page.getByTestId('pagination-previous')).toBeDisabled();
    await expect(page.getByTestId('pagination-next')).toBeDisabled();
  });

  test('preserves the configured URL across view and edit returns', async ({ page }) => {
    await seedTodos(page, 12, 'Return navigation');

    await page.goto('/?limit=5&offset=5');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 2 of 3');
    const firstRow = page.locator('[data-testid^="todo-list-row-"]').first();
    const rowTestId = await firstRow.getAttribute('data-testid');
    const todoId = rowTestId?.replace('todo-list-row-', '') ?? '';

    await firstRow.getByRole('link', { name: /^view/i }).click();
    await expect(page).toHaveURL(`/todos/${todoId}?limit=5&offset=5`);
    await page.getByRole('link', { name: 'Back to TODO list' }).click();
    await expect(page).toHaveURL('/?limit=5&offset=5');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 2 of 3');

    await page.getByTestId(`todo-list-row-${todoId}`).getByRole('link', { name: /^edit/i }).click();
    await expect(page).toHaveURL(`/todos/${todoId}/edit?limit=5&offset=5`);
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page).toHaveURL('/?limit=5&offset=5');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 2 of 3');
  });

  test('clamps and updates the URL after deleting the last TODO on the last page', async ({
    page,
  }) => {
    const created = await seedTodos(page, 11, 'Delete last');
    const oldest = created[0];

    await page.goto('/');
    await page.getByTestId('pagination-next').click();
    await expect(page).toHaveURL('/?limit=10&offset=10');
    await page
      .getByTestId(`todo-list-row-${oldest.id}`)
      .getByRole('link', { name: /^delete/i })
      .click();
    await expect(page).toHaveURL(`/todos/${oldest.id}/delete?limit=10&offset=10`);
    await page.getByRole('button', { name: 'Delete TODO' }).click();

    await expect(page).toHaveURL('/?limit=10&offset=0');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 1 of 1');
    await expect(page.getByTestId('todo-list-total')).toHaveText('Total: 10 TODOs');
    await expect(page.getByTestId(`todo-list-row-${oldest.id}`)).toHaveCount(0);
  });

  test('resets offset to 0 while keeping a custom limit when adding a TODO', async ({ page }) => {
    await seedTodos(page, 12, 'Add custom limit');

    await page.goto('/?limit=5&offset=5');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 2 of 3');

    const newDescription = uniqueDescription('Newest custom limit', 1);
    await page.getByLabel('New TODO').fill(newDescription);
    await page.getByRole('button', { name: 'Add TODO' }).click();

    await expect(page).toHaveURL('/?limit=5&offset=0');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 1 of 3');
    await expect(page.getByTestId('todo-list-total')).toHaveText('Total: 13 TODOs');
    await expect(page.locator('[data-testid^="todo-list-row-"]').first()).toContainText(
      newDescription,
    );
  });
});
