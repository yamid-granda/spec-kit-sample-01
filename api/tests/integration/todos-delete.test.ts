import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vite-plus/test';
import { createApp } from '../../src/app';
import { ensureTestMigrations, prisma, resetTodos } from '../helpers/db';

const app = createApp();

beforeAll(() => {
  ensureTestMigrations();
});

beforeEach(async () => {
  await resetTodos();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('TODO delete flow', () => {
  it('permanently removes a TODO and keeps other TODOs intact', async () => {
    const keep = await request(app).post('/api/v1/todos').send({ description: 'Keep me' });
    const remove = await request(app).post('/api/v1/todos').send({ description: 'Remove me' });

    const deleted = await request(app).delete(`/api/v1/todos/${remove.body.id}`);
    expect(deleted.status).toBe(204);

    const secondApp = createApp();
    const list = await request(secondApp).get('/api/v1/todos');
    expect(list.status).toBe(200);
    expect(list.body).toMatchObject({ total: 1, limit: 10, offset: 0 });
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0]).toMatchObject({
      id: keep.body.id,
      description: 'Keep me',
    });

    const fetched = await request(secondApp).get(`/api/v1/todos/${remove.body.id}`);
    expect(fetched.status).toBe(404);
    expect(await prisma.todo.count()).toBe(1);
  });

  it('returns NOT_FOUND when deleting an already deleted or missing TODO', async () => {
    const created = await request(app).post('/api/v1/todos').send({ description: 'One' });
    await request(app).delete(`/api/v1/todos/${created.body.id}`);

    const again = await request(app).delete(`/api/v1/todos/${created.body.id}`);
    expect(again.status).toBe(404);
    expect(again.body.error.code).toBe('NOT_FOUND');

    const malformed = await request(app).delete('/api/v1/todos/not-a-uuid');
    expect(malformed.status).toBe(404);
    expect(malformed.body.error.code).toBe('NOT_FOUND');
  });
});
