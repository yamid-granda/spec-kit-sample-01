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

describe('TODO update contract', () => {
  it('updates a TODO and returns the Todo schema', async () => {
    const created = await request(app).post('/api/v1/todos').send({ description: 'Buy milk' });
    const response = await request(app)
      .patch(`/api/v1/todos/${created.body.id}`)
      .send({ description: 'Buy oat milk' });

    expect(response.status).toBe(200);
    assertMatchesSchema('Todo', response.body);
    expect(response.body.description).toBe('Buy oat milk');
  });

  it('returns a validation error for an empty description', async () => {
    const created = await request(app).post('/api/v1/todos').send({ description: 'Buy milk' });
    const response = await request(app)
      .patch(`/api/v1/todos/${created.body.id}`)
      .send({ description: '   ' });

    expect(response.status).toBe(400);
    assertMatchesSchema('ErrorResponse', response.body);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns NOT_FOUND for an unknown TODO', async () => {
    const response = await request(app)
      .patch('/api/v1/todos/00000000-0000-4000-8000-000000000000')
      .send({ description: 'Updated' });

    expect(response.status).toBe(404);
    assertMatchesSchema('ErrorResponse', response.body);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});
