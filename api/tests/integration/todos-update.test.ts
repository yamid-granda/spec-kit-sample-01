import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vite-plus/test';
import { createApp } from '../../src/app';
import { ensureTestMigrations, prisma, resetTodos } from '../helpers/db';

const app = createApp();
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

beforeAll(() => {
  ensureTestMigrations();
});

beforeEach(async () => {
  await resetTodos();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('TODO update flow', () => {
  it('updates the description, preserves createdAt, and refreshes updatedAt', async () => {
    const created = await request(app).post('/api/v1/todos').send({ description: 'Buy milk' });
    await wait(10);

    const updated = await request(app)
      .patch(`/api/v1/todos/${created.body.id}`)
      .send({ description: '  Buy oat milk  ' });

    expect(updated.status).toBe(200);
    expect(updated.body.description).toBe('Buy oat milk');
    expect(updated.body.createdAt).toBe(created.body.createdAt);
    expect(new Date(updated.body.updatedAt).getTime()).toBeGreaterThan(
      new Date(created.body.updatedAt).getTime(),
    );
  });

  it('refreshes updatedAt when saving an unchanged description', async () => {
    const created = await request(app).post('/api/v1/todos').send({ description: 'Buy milk' });
    await wait(10);

    const updated = await request(app)
      .patch(`/api/v1/todos/${created.body.id}`)
      .send({ description: 'Buy milk' });

    expect(updated.status).toBe(200);
    expect(updated.body.description).toBe('Buy milk');
    expect(new Date(updated.body.updatedAt).getTime()).toBeGreaterThan(
      new Date(created.body.updatedAt).getTime(),
    );
    expect(await prisma.todo.count()).toBe(1);
  });

  it('rejects whitespace-only updates and keeps the previous description', async () => {
    const created = await request(app).post('/api/v1/todos').send({ description: 'Buy milk' });
    const response = await request(app)
      .patch(`/api/v1/todos/${created.body.id}`)
      .send({ description: ' \n ' });

    expect(response.status).toBe(400);
    expect(response.body.error.fieldErrors.description).toBeTruthy();

    const fetched = await request(app).get(`/api/v1/todos/${created.body.id}`);
    expect(fetched.body.description).toBe('Buy milk');
    expect(fetched.body.updatedAt).toBe(created.body.updatedAt);
  });

  it('returns NOT_FOUND for missing or malformed ids', async () => {
    const unknown = await request(app)
      .patch('/api/v1/todos/00000000-0000-4000-8000-000000000000')
      .send({ description: 'Updated' });
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('NOT_FOUND');

    const malformed = await request(app)
      .patch('/api/v1/todos/not-a-uuid')
      .send({ description: 'Updated' });
    expect(malformed.status).toBe(404);
    expect(malformed.body.error.code).toBe('NOT_FOUND');
  });
});
