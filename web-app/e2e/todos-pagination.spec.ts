import { expect, test, type Page } from '@playwright/test';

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

async function seedTodos(page: Page, count: number): Promise<string[]> {
  const ids: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const response = await page.request.post('/api/v1/todos', {
      data: { description: uniqueDescription('Paged task', index) },
    });
    expect(response.status()).toBe(201);
    const created = (await response.json()) as Todo;
    ids.push(created.id);
  }
  return ids;
}

async function deleteTodos(page: Page, ids: string[]): Promise<void> {
  await Promise.all(
    ids.map(async (id) => {
      await page.request.delete(`/api/v1/todos/${id}`);
    }),
  );
}

async function fetchPage(page: Page, offset: number): Promise<PaginatedTodos> {
  const response = await page.request.get(`/api/v1/todos?limit=10&offset=${offset}`);
  expect(response.status()).toBe(200);
  return (await response.json()) as PaginatedTodos;
}

test.describe('TODO list pagination browsing', () => {
  test('browses bounded newest-first pages with accessible previous/next controls', async ({
    page,
  }) => {
    const seededIds = await seedTodos(page, 25);

    try {
      const firstPage = await fetchPage(page, 0);
      expect(firstPage.limit).toBe(10);
      expect(firstPage.offset).toBe(0);
      expect(firstPage.total).toBeGreaterThanOrEqual(25);

      await page.goto('/');
      await expect(page).toHaveURL('/?limit=10&offset=0');

      const listRows = page.locator('[data-testid^="todo-list-row-"]');
      await expect(listRows).toHaveCount(firstPage.items.length);
      expect(firstPage.items.length).toBeLessThanOrEqual(10);
      for (const [index, item] of firstPage.items.entries()) {
        expect(await listRows.nth(index).getAttribute('data-testid')).toBe(
          `todo-list-row-${item.id}`,
        );
      }
      expect(firstPage.items[0].id).toBe(seededIds[seededIds.length - 1]);

      const startIndex = 1;
      const totalPages = Math.ceil(firstPage.total / firstPage.limit);
      await expect(page.getByTestId('todo-list-page-status')).toHaveText(
        `Page ${startIndex} of ${totalPages}`,
      );
      await expect(page.getByTestId('todo-list-total')).toHaveText(
        `Total: ${firstPage.total} TODOs`,
      );
      await expect(page.getByTestId('pagination-previous')).toBeDisabled();
      await expect(page.getByTestId('pagination-next')).toBeEnabled();
      await expect(page.getByRole('navigation', { name: 'Pagination' })).toBeVisible();

      const pageChangeStartedAt = Date.now();
      await page.getByTestId('pagination-next').click();
      await expect(page).toHaveURL('/?limit=10&offset=10');

      const secondPage = await fetchPage(page, 10);
      await expect(page.getByTestId('todo-list-page-status')).toHaveText(`Page 2 of ${totalPages}`);
      expect(Date.now() - pageChangeStartedAt).toBeLessThan(2000);
      await expect(listRows).toHaveCount(secondPage.items.length);
      for (const [index, item] of secondPage.items.entries()) {
        expect(await listRows.nth(index).getAttribute('data-testid')).toBe(
          `todo-list-row-${item.id}`,
        );
      }
      await expect(page.getByTestId('pagination-previous')).toBeEnabled();
      await expect(page.getByTestId('pagination-next')).toBeEnabled();

      await page.getByTestId('pagination-previous').click();

      await expect(page).toHaveURL('/?limit=10&offset=0');
      await expect(page.getByTestId('todo-list-page-status')).toHaveText(`Page 1 of ${totalPages}`);
      await expect(listRows).toHaveCount(firstPage.items.length);
      await expect(page.getByTestId('pagination-previous')).toBeDisabled();

      const lastPage = await fetchPage(page, (totalPages - 1) * 10);
      let currentPageNumber = 1;
      while (currentPageNumber < totalPages) {
        await page.getByTestId('pagination-next').click();
        currentPageNumber += 1;
        await expect(page).toHaveURL(`/?limit=10&offset=${(currentPageNumber - 1) * 10}`);
        await expect(page.getByTestId('todo-list-page-status')).toHaveText(
          `Page ${currentPageNumber} of ${totalPages}`,
        );
      }
      await expect(listRows).toHaveCount(lastPage.items.length);
      for (const [index, item] of lastPage.items.entries()) {
        expect(await listRows.nth(index).getAttribute('data-testid')).toBe(
          `todo-list-row-${item.id}`,
        );
      }
      await expect(page.getByTestId('pagination-next')).toBeDisabled();
      await expect(page.getByTestId('pagination-previous')).toBeEnabled();
    } finally {
      await deleteTodos(page, seededIds);
    }
  });

  test('shows a clear load error without stale rows and recovers on retry', async ({ page }) => {
    const seededIds = await seedTodos(page, 12);
    let shouldFail = true;
    await page.route('**/api/v1/todos?*', async (route) => {
      if (shouldFail && route.request().method() === 'GET') {
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({
            error: { code: 'INTERNAL_ERROR', message: 'Storage unavailable' },
          }),
        });
        return;
      }
      await route.continue();
    });

    try {
      await page.goto('/');
      await expect(page).toHaveURL('/?limit=10&offset=0');

      await expect(page.getByTestId('todo-list-error')).toHaveText('Storage unavailable');
      await expect(page.getByTestId('todo-list-empty')).toHaveCount(0);
      await expect(page.getByTestId('todo-list-table')).toHaveCount(0);
      await expect(page.getByTestId('pagination-nav')).toHaveCount(0);

      shouldFail = false;
      await page.getByRole('button', { name: 'Retry' }).click();

      await expect(page.getByTestId('todo-list-error')).toHaveCount(0);
      await expect(page.getByTestId('pagination-nav')).toBeVisible();
      await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 1 of 2');
      await expect(page.getByTestId('todo-list-total')).toHaveText('Total: 12 TODOs');
    } finally {
      await page.unroute('**/api/v1/todos?*');
      await deleteTodos(page, seededIds);
    }
  });

  test('shows all TODOs on one page with disabled controls when fewer than the page size exist', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page).toHaveURL('/?limit=10&offset=0');
    const before = await fetchPage(page, 0);

    if (before.total === 0) {
      await expect(page.getByTestId('todo-list-empty')).toBeVisible();
      await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 1 of 1');
      await expect(page.getByTestId('todo-list-total')).toHaveText('Total: 0 TODOs');
      await expect(page.getByTestId('pagination-previous')).toBeDisabled();
      await expect(page.getByTestId('pagination-next')).toBeDisabled();
      return;
    }

    const totalPages = Math.ceil(before.total / before.limit);
    await expect(page.getByTestId('todo-list-page-status')).toHaveText(`Page 1 of ${totalPages}`);
    if (totalPages === 1) {
      await expect(page.getByTestId('pagination-previous')).toBeDisabled();
      await expect(page.getByTestId('pagination-next')).toBeDisabled();
    }
  });
});
