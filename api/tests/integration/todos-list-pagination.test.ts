import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vite-plus/test';
import { createApp } from '../../src/app';
import { ensureTestMigrations, prisma, resetTodos } from '../helpers/db';

const app = createApp();
const baseTime = Date.parse('2026-01-01T00:00:00.000Z');

async function seedTodos(count: number): Promise<void> {
  await prisma.todo.createMany({
    data: Array.from({ length: count }, (_, index) => {
      const timestamp = new Date(baseTime + index * 1000);
      return {
        id: randomUUID(),
        description: `TODO ${String(index).padStart(3, '0')}`,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
    }),
  });
}

beforeAll(() => {
  ensureTestMigrations();
});

beforeEach(async () => {
  await resetTodos();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('TODO list pagination API', () => {
  it('returns an empty page with zero total for an empty list', async () => {
    const response = await request(app).get('/api/v1/todos');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ items: [], total: 0, limit: 10, offset: 0 });
  });

  it('applies the default limit of 10 and returns newest-created first', async () => {
    await seedTodos(25);
    const response = await request(app).get('/api/v1/todos');

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(25);
    expect(response.body.limit).toBe(10);
    expect(response.body.offset).toBe(0);
    expect(response.body.items).toHaveLength(10);
    expect(response.body.items.map((todo: { description: string }) => todo.description)).toEqual([
      'TODO 024',
      'TODO 023',
      'TODO 022',
      'TODO 021',
      'TODO 020',
      'TODO 019',
      'TODO 018',
      'TODO 017',
      'TODO 016',
      'TODO 015',
    ]);
  });

  it('returns a custom page slice with accurate metadata', async () => {
    await seedTodos(25);
    const response = await request(app).get('/api/v1/todos?limit=5&offset=5');

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(25);
    expect(response.body.limit).toBe(5);
    expect(response.body.offset).toBe(5);
    expect(response.body.items.map((todo: { description: string }) => todo.description)).toEqual([
      'TODO 019',
      'TODO 018',
      'TODO 017',
      'TODO 016',
      'TODO 015',
    ]);
  });

  it('allows the maximum page size of 100 and never returns more than 100 TODOs', async () => {
    await seedTodos(105);
    const response = await request(app).get('/api/v1/todos?limit=100&offset=0');

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(105);
    expect(response.body.limit).toBe(100);
    expect(response.body.offset).toBe(0);
    expect(response.body.items).toHaveLength(100);
    expect(response.body.items[0].description).toBe('TODO 104');
  });

  it('rejects invalid pagination values with validation errors and no TODO data', async () => {
    await seedTodos(3);
    const invalidRequests = [
      '/api/v1/todos?limit=101',
      '/api/v1/todos?limit=-1',
      '/api/v1/todos?offset=-1',
      '/api/v1/todos?limit=1.5',
      '/api/v1/todos?offset=abc',
      '/api/v1/todos?limit=',
      '/api/v1/todos?limit=10&limit=5',
    ];

    for (const path of invalidRequests) {
      const response = await request(app).get(path);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body).not.toHaveProperty('items');
      expect(response.body).not.toHaveProperty('total');
      expect(response.body.error.fieldErrors).toBeTruthy();
    }

    const aboveMax = await request(app).get('/api/v1/todos?limit=101');
    expect(aboveMax.body.error.fieldErrors.limit).toBeTruthy();
    const negativeOffset = await request(app).get('/api/v1/todos?offset=-1');
    expect(negativeOffset.body.error.fieldErrors.offset).toBeTruthy();
  });

  it('accepts a zero limit and returns an empty items array with accurate metadata', async () => {
    await seedTodos(25);
    const response = await request(app).get('/api/v1/todos?limit=0&offset=0');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ items: [], total: 25, limit: 0, offset: 0 });
  });

  it('returns an empty page with accurate metadata when offset is at or beyond the total', async () => {
    await seedTodos(25);
    const atTotal = await request(app).get('/api/v1/todos?limit=10&offset=25');
    expect(atTotal.status).toBe(200);
    expect(atTotal.body).toEqual({ items: [], total: 25, limit: 10, offset: 25 });

    const beyondTotal = await request(app).get('/api/v1/todos?limit=10&offset=999');
    expect(beyondTotal.status).toBe(200);
    expect(beyondTotal.body).toEqual({ items: [], total: 25, limit: 10, offset: 999 });
  });

  it('pages through every TODO exactly once in newest-first order', async () => {
    await seedTodos(25);
    const allIds: string[] = [];
    const limits = [10, 10, 10];

    for (let pageIndex = 0; pageIndex < limits.length; pageIndex += 1) {
      const response = await request(app).get(
        `/api/v1/todos?limit=${limits[pageIndex]}&offset=${pageIndex * 10}`,
      );
      expect(response.status).toBe(200);
      expect(response.body.total).toBe(25);
      expect(response.body.limit).toBe(10);
      expect(response.body.offset).toBe(pageIndex * 10);
      allIds.push(...response.body.items.map((todo: { id: string }) => todo.id));
    }

    const persisted = await prisma.todo.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    expect(allIds).toHaveLength(25);
    expect(new Set(allIds).size).toBe(25);
    expect(allIds).toEqual(persisted.map((todo) => todo.id));
  });

  it('orders TODOs with identical creation timestamps deterministically by id descending', async () => {
    const createdAt = new Date('2026-02-01T12:00:00.000Z');
    const ids = Array.from(
      { length: 12 },
      (_, index) => `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    );
    await prisma.todo.createMany({
      data: ids.map((id) => ({
        id,
        description: `Tie ${id.slice(-2)}`,
        createdAt,
        updatedAt: createdAt,
      })),
    });
    const expectedOrder = [...ids].sort().reverse();

    const firstPage = await request(app).get('/api/v1/todos?limit=10&offset=0');
    expect(firstPage.status).toBe(200);
    expect(firstPage.body.items.map((todo: { id: string }) => todo.id)).toEqual(
      expectedOrder.slice(0, 10),
    );

    const secondPage = await request(app).get('/api/v1/todos?limit=10&offset=10');
    expect(secondPage.status).toBe(200);
    expect(secondPage.body.items.map((todo: { id: string }) => todo.id)).toEqual(
      expectedOrder.slice(10),
    );
    expect(new Set([...expectedOrder.slice(0, 10), ...expectedOrder.slice(10)]).size).toBe(12);
  });

  it('persists paging order and metadata across separate app instances', async () => {
    await seedTodos(12);
    const secondApp = createApp();
    const firstPage = await request(secondApp).get('/api/v1/todos?limit=10&offset=0');
    const secondPage = await request(secondApp).get('/api/v1/todos?limit=10&offset=10');

    expect(firstPage.status).toBe(200);
    expect(secondPage.status).toBe(200);
    expect(firstPage.body).toMatchObject({ total: 12, limit: 10, offset: 0 });
    expect(secondPage.body).toMatchObject({ total: 12, limit: 10, offset: 10 });
    const descriptions = [
      ...firstPage.body.items.map((todo: { description: string }) => todo.description),
      ...secondPage.body.items.map((todo: { description: string }) => todo.description),
    ];
    expect(descriptions).toHaveLength(12);
    expect(new Set(descriptions).size).toBe(12);
    expect(descriptions[0]).toBe('TODO 011');
    expect(descriptions[11]).toBe('TODO 000');
  });

  it('reports accurate metadata for a valid page after concurrent inserts', async () => {
    await seedTodos(25);
    const first = await request(app).get('/api/v1/todos?limit=10&offset=0');
    expect(first.body.total).toBe(25);

    const created = await request(app)
      .post('/api/v1/todos')
      .send({ description: 'Inserted later' });
    expect(created.status).toBe(201);

    const second = await request(app).get('/api/v1/todos?limit=10&offset=10');
    expect(second.status).toBe(200);
    expect(second.body.total).toBe(26);
    expect(second.body.limit).toBe(10);
    expect(second.body.offset).toBe(10);
    expect(second.body.items).toHaveLength(10);
    expect(new Set(second.body.items.map((todo: { id: string }) => todo.id)).size).toBe(10);
  });

  it('keeps p95 list latency under 200 ms with bounded take/skip queries', async () => {
    await seedTodos(250);
    await request(app).get('/api/v1/todos?limit=10&offset=0');

    const latencies: number[] = [];
    for (let sample = 0; sample < 40; sample += 1) {
      const offset = (sample % 5) * 10;
      const startedAt = performance.now();
      const response = await request(app).get(`/api/v1/todos?limit=10&offset=${offset}`);
      latencies.push(performance.now() - startedAt);

      expect(response.status).toBe(200);
      expect(response.body.total).toBe(250);
      expect(response.body.limit).toBe(10);
      expect(response.body.offset).toBe(offset);
      expect(response.body.items.length).toBeLessThanOrEqual(10);
    }

    latencies.sort((left, right) => left - right);
    const p95 = latencies[Math.ceil(latencies.length * 0.95) - 1];
    expect(p95).toBeLessThan(200);
  });

  it('keeps page items and total from one consistent snapshot during concurrent deletes', async () => {
    await seedTodos(30);
    const persisted = await prisma.todo.findMany({ orderBy: [{ createdAt: 'asc' }] });

    const readRequests = Array.from({ length: 60 }, async () => {
      const response = await request(app).get('/api/v1/todos?limit=100&offset=0');
      expect(response.status).toBe(200);
      expect(response.body.limit).toBe(100);
      expect(response.body.offset).toBe(0);
      expect(response.body.items).toHaveLength(response.body.total);
      const ids = response.body.items.map((todo: { id: string }) => todo.id);
      expect(new Set(ids).size).toBe(ids.length);
    });
    const deleteRequests = persisted.map((todo) => request(app).delete(`/api/v1/todos/${todo.id}`));

    const deletions = await Promise.all(deleteRequests);
    for (const deletion of deletions) {
      expect(deletion.status).toBe(204);
    }
    await Promise.all(readRequests);
    expect(await prisma.todo.count()).toBe(0);
  });
});
