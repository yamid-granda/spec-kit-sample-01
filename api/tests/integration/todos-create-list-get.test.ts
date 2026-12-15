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

describe('TODO add and view flows', () => {
  it('creates a TODO with trimmed description and automatic timestamps', async () => {
    const response = await request(app).post('/api/v1/todos').send({ description: '  Buy milk  ' });

    expect(response.status).toBe(201);
    expect(response.body.description).toBe('Buy milk');
    expect(new Date(response.body.createdAt).toString()).not.toBe('Invalid Date');
    expect(new Date(response.body.updatedAt).toString()).not.toBe('Invalid Date');
  });

  it('rejects empty or whitespace-only descriptions and stores nothing', async () => {
    const response = await request(app).post('/api/v1/todos').send({ description: ' \t\n ' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.fieldErrors.description).toBeTruthy();
    expect(await prisma.todo.count()).toBe(0);
  });

  it('rejects malformed or extra-field request bodies', async () => {
    const malformed = await request(app)
      .post('/api/v1/todos')
      .set('Content-Type', 'application/json')
      .send('{"description":');
    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe('VALIDATION_ERROR');

    const extra = await request(app)
      .post('/api/v1/todos')
      .send({ description: 'One', priority: 'high' });
    expect(extra.status).toBe(400);
    expect(extra.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('lists TODOs newest-created first', async () => {
    const older = await prisma.todo.create({
      data: {
        description: 'Older',
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        updatedAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    });
    const newer = await prisma.todo.create({
      data: {
        description: 'Newer',
        createdAt: new Date('2026-01-02T10:00:00.000Z'),
        updatedAt: new Date('2026-01-02T10:00:00.000Z'),
      },
    });

    const response = await request(app).get('/api/v1/todos');
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ total: 2, limit: 10, offset: 0 });
    expect(response.body.items.map((todo: { id: string }) => todo.id)).toEqual([
      newer.id,
      older.id,
    ]);
  });

  it('persists created TODOs across separate app instances', async () => {
    const created = await request(app)
      .post('/api/v1/todos')
      .send({ description: 'Persisted TODO' });

    const secondApp = createApp();
    const fetched = await request(secondApp).get(`/api/v1/todos/${created.body.id}`);

    expect(fetched.status).toBe(200);
    expect(fetched.body).toMatchObject({
      id: created.body.id,
      description: 'Persisted TODO',
      createdAt: created.body.createdAt,
      updatedAt: created.body.updatedAt,
    });
  });

  it('returns NOT_FOUND for unknown or malformed ids', async () => {
    const unknown = await request(app).get('/api/v1/todos/00000000-0000-4000-8000-000000000000');
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('NOT_FOUND');

    const malformed = await request(app).get('/api/v1/todos/not-a-uuid');
    expect(malformed.status).toBe(404);
    expect(malformed.body.error.code).toBe('NOT_FOUND');
  });
});
