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

function todoDescription(prefix: string, index: number): string {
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
      data: { description: todoDescription(prefix, index) },
    });
    expect(response.status()).toBe(201);
    created.push((await response.json()) as Todo);
  }
  return created;
}

test.describe('TODO list pagination consistency', () => {
  test.beforeEach(async ({ page }) => {
    await deleteAllTodos(page.request);
  });

  test.afterEach(async ({ page }) => {
    await deleteAllTodos(page.request);
  });

  test('deleting the only TODO on the last page moves to the previous non-empty page', async ({
    page,
  }) => {
    const created = await seedTodos(page, 11, 'Last page item');
    const oldest = created[0];

    await page.goto('/');
    await expect(page).toHaveURL('/?limit=10&offset=0');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 1 of 2');
    await page.getByTestId('pagination-next').click();
    await expect(page).toHaveURL('/?limit=10&offset=10');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 2 of 2');
    await expect(page.getByTestId(`todo-list-row-${oldest.id}`)).toBeVisible();

    await page
      .getByTestId(`todo-list-row-${oldest.id}`)
      .getByRole('link', { name: /^delete/i })
      .click();
    await expect(page).toHaveURL(new RegExp(`/todos/${oldest.id}/delete\\?limit=10&offset=10$`));
    await page.getByRole('button', { name: 'Delete TODO' }).click();

    await expect(page).toHaveURL('/?limit=10&offset=0');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 1 of 1');
    await expect(page.getByTestId('todo-list-total')).toHaveText('Total: 10 TODOs');
    await expect(page.getByTestId(`todo-list-row-${oldest.id}`)).toHaveCount(0);
    await expect(page.getByTestId('pagination-previous')).toBeDisabled();
    await expect(page.getByTestId('pagination-next')).toBeDisabled();
  });

  test('deleting the only TODO in the list shows the empty first page with disabled controls', async ({
    page,
  }) => {
    const [onlyTodo] = await seedTodos(page, 1, 'Only item');

    await page.goto('/');
    await expect(page).toHaveURL('/?limit=10&offset=0');
    await expect(page.getByTestId(`todo-list-row-${onlyTodo.id}`)).toBeVisible();
    await page
      .getByTestId(`todo-list-row-${onlyTodo.id}`)
      .getByRole('link', { name: /^delete/i })
      .click();
    await expect(page).toHaveURL(new RegExp(`/todos/${onlyTodo.id}/delete\\?limit=10&offset=0$`));
    await page.getByRole('button', { name: 'Delete TODO' }).click();

    await expect(page).toHaveURL('/?limit=10&offset=0');
    await expect(page.getByTestId('todo-list-empty')).toBeVisible();
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 1 of 1');
    await expect(page.getByTestId('todo-list-total')).toHaveText('Total: 0 TODOs');
    await expect(page.getByTestId('pagination-previous')).toBeDisabled();
    await expect(page.getByTestId('pagination-next')).toBeDisabled();
  });

  test('adding a TODO from a later page shows the new TODO on the first page with incremented total', async ({
    page,
  }) => {
    await seedTodos(page, 11, 'Add from page two');

    await page.goto('/');
    await page.getByTestId('pagination-next').click();
    await expect(page).toHaveURL('/?limit=10&offset=10');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 2 of 2');

    const newDescription = todoDescription('Newest added', 99);
    await page.getByLabel('New TODO').fill(newDescription);
    await page.getByRole('button', { name: 'Add TODO' }).click();

    await expect(page).toHaveURL('/?limit=10&offset=0');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 1 of 2');
    await expect(page.getByTestId('todo-list-total')).toHaveText('Total: 12 TODOs');
    const firstRow = page.locator('[data-testid^="todo-list-row-"]').first();
    await expect(firstRow).toContainText(newDescription);
    await expect(page.getByTestId('pagination-previous')).toBeDisabled();
    await expect(page.getByTestId('pagination-next')).toBeEnabled();
  });

  test('clamps to a valid page when the remembered page disappears after an external delete', async ({
    page,
  }) => {
    const created = await seedTodos(page, 11, 'Stale page item');

    await page.goto('/');
    await page.getByTestId('pagination-next').click();
    await expect(page).toHaveURL('/?limit=10&offset=10');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 2 of 2');
    const secondPageRow = page.locator('[data-testid^="todo-list-row-"]').first();
    await secondPageRow.getByRole('link', { name: /^view/i }).click();
    await expect(page).toHaveURL(new RegExp(`/todos/${created[0].id}\\?limit=10&offset=10$`));

    const deleteResponse = await page.request.delete(`/api/v1/todos/${created[0].id}`);
    expect(deleteResponse.status()).toBe(204);

    await page.getByRole('link', { name: 'Back to TODO list' }).click();
    await expect(page).toHaveURL('/?limit=10&offset=0');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 1 of 1');
    await expect(page.getByTestId('todo-list-total')).toHaveText('Total: 10 TODOs');
    await expect(page.locator('[data-testid^="todo-list-row-"]')).toHaveCount(10);
    await expect(page.getByTestId('pagination-previous')).toBeDisabled();
    await expect(page.getByTestId('pagination-next')).toBeDisabled();
  });

  test('returning from an edit on a later page shows the valid page reflecting the change', async ({
    page,
  }) => {
    const created = await seedTodos(page, 11, 'Edit page two');

    await page.goto('/');
    await page.getByTestId('pagination-next').click();
    await expect(page).toHaveURL('/?limit=10&offset=10');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 2 of 2');
    const oldest = created[0];
    const row = page.getByTestId(`todo-list-row-${oldest.id}`);
    await row.getByRole('link', { name: /^edit/i }).click();
    await expect(page).toHaveURL(new RegExp(`/todos/${oldest.id}/edit\\?limit=10&offset=10$`));

    const updatedDescription = todoDescription('Edited on page two', 0);
    await page.getByLabel('Description').fill(updatedDescription);
    await page.getByRole('button', { name: 'Save' }).click();

    await expect(page).toHaveURL('/?limit=10&offset=10');
    await expect(page.getByTestId('todo-list-page-status')).toHaveText('Page 2 of 2');
    await expect(page.getByTestId('todo-list-total')).toHaveText('Total: 11 TODOs');
    await expect(page.getByTestId(`todo-list-row-${oldest.id}`)).toContainText(updatedDescription);
  });
});
