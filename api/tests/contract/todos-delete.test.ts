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

describe('TODO delete contract', () => {
  it('deletes a TODO with a 204 response and then returns NOT_FOUND', async () => {
    const created = await request(app).post('/api/v1/todos').send({ description: 'Buy milk' });

    const deleted = await request(app).delete(`/api/v1/todos/${created.body.id}`);
    expect(deleted.status).toBe(204);
    expect(deleted.text).toBe('');

    const missing = await request(app).get(`/api/v1/todos/${created.body.id}`);
    expect(missing.status).toBe(404);
    assertMatchesSchema('ErrorResponse', missing.body);
    expect(missing.body.error.code).toBe('NOT_FOUND');
  });

  it('returns a NOT_FOUND error response for an unknown TODO', async () => {
    const response = await request(app).delete(
      '/api/v1/todos/00000000-0000-4000-8000-000000000000',
    );

    expect(response.status).toBe(404);
    assertMatchesSchema('ErrorResponse', response.body);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});
