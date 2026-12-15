import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vite-plus/test';
import { createApp } from '../../src/app';
import { ensureTestMigrations, prisma, resetTodos } from '../helpers/db';
import { assertMatchesSchema } from '../helpers/openapi';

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

describe('TODO list/create/get contract', () => {
  it('creates a TODO matching the Todo schema', async () => {
    const response = await request(app).post('/api/v1/todos').send({ description: '  Buy milk  ' });

    expect(response.status).toBe(201);
    assertMatchesSchema('Todo', response.body);
    expect(response.body.description).toBe('Buy milk');
  });

  it('returns a validation error response for whitespace-only descriptions', async () => {
    const response = await request(app).post('/api/v1/todos').send({ description: '   ' });

    expect(response.status).toBe(400);
    assertMatchesSchema('ErrorResponse', response.body);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('lists TODOs matching the Todo schema', async () => {
    await request(app).post('/api/v1/todos').send({ description: 'One' });
    const response = await request(app).get('/api/v1/todos');

    expect(response.status).toBe(200);
    assertMatchesSchema('PaginatedTodos', response.body);
    expect(response.body.items).toHaveLength(1);
    expect(response.body).toMatchObject({ total: 1, limit: 10, offset: 0 });
  });

  it('gets a TODO by id and returns NOT_FOUND for an unknown id', async () => {
    const created = await request(app).post('/api/v1/todos').send({ description: 'One' });
    const found = await request(app).get(`/api/v1/todos/${created.body.id}`);

    expect(found.status).toBe(200);
    assertMatchesSchema('Todo', found.body);

    const missing = await request(app).get('/api/v1/todos/00000000-0000-4000-8000-000000000000');
    expect(missing.status).toBe(404);
    assertMatchesSchema('ErrorResponse', missing.body);
    expect(missing.body.error.code).toBe('NOT_FOUND');
  });
});
