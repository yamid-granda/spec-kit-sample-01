import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { parse } from 'yaml';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vite-plus/test';
import { createApp } from '../../src/app';
import { ensureTestMigrations, prisma, resetTodos } from '../helpers/db';
import { assertMatchesSchema } from '../helpers/openapi';

const app = createApp();
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const contract = parse(readFileSync(path.join(repoRoot, 'contracts', 'openapi.yaml'), 'utf8')) as {
  paths: Record<
    string,
    { get: { parameters: Array<{ $ref: string }>; responses: Record<string, unknown> } }
  >;
  components: {
    parameters: Record<string, { name: string; in: string; schema: Record<string, unknown> }>;
    schemas: Record<string, Record<string, unknown>>;
  };
};

beforeAll(() => {
  ensureTestMigrations();
});

beforeEach(async () => {
  await resetTodos();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('TODO list pagination contract', () => {
  it('declares limit/offset parameters, defaults, maximum, envelope metadata, and 400 response', () => {
    const listOperation = contract.paths['/todos'].get;
    const refs = listOperation.parameters.map((parameter) => parameter.$ref);
    expect(refs).toEqual(['#/components/parameters/Limit', '#/components/parameters/Offset']);

    const limit = contract.components.parameters.Limit;
    expect(limit.name).toBe('limit');
    expect(limit.in).toBe('query');
    expect(limit.schema).toMatchObject({ type: 'integer', minimum: 0, maximum: 100, default: 10 });

    const offset = contract.components.parameters.Offset;
    expect(offset.name).toBe('offset');
    expect(offset.in).toBe('query');
    expect(offset.schema).toMatchObject({ type: 'integer', minimum: 0, default: 0 });

    expect(listOperation.responses['400']).toBeTruthy();

    const metadata = contract.components.schemas.PaginationMetadata;
    expect(metadata.required).toEqual(['total', 'limit', 'offset']);

    const envelope = contract.components.schemas.PaginatedTodos as {
      allOf: Array<Record<string, unknown>>;
    };
    expect(envelope.allOf[0]).toEqual({ $ref: '#/components/schemas/PaginationMetadata' });
    expect(envelope.allOf[1]).toMatchObject({
      required: ['items'],
      properties: { items: { type: 'array', maxItems: 100 } },
    });
  });

  it('returns list responses matching the PaginatedTodos schema with default metadata', async () => {
    const created = await request(app).post('/api/v1/todos').send({ description: 'One' });
    expect(created.status).toBe(201);
    await request(app).post('/api/v1/todos').send({ description: 'Two' });

    const response = await request(app).get('/api/v1/todos');

    expect(response.status).toBe(200);
    assertMatchesSchema('PaginatedTodos', response.body);
    expect(response.body).toMatchObject({ total: 2, limit: 10, offset: 0 });
    expect(response.body.items).toHaveLength(2);
  });

  it('returns custom and out-of-range pages matching the PaginatedTodos schema', async () => {
    for (let index = 0; index < 12; index += 1) {
      await request(app)
        .post('/api/v1/todos')
        .send({ description: `TODO ${index}` });
    }

    const custom = await request(app).get('/api/v1/todos?limit=5&offset=5');
    expect(custom.status).toBe(200);
    assertMatchesSchema('PaginatedTodos', custom.body);
    expect(custom.body).toMatchObject({ total: 12, limit: 5, offset: 5 });
    expect(custom.body.items).toHaveLength(5);

    const beyond = await request(app).get('/api/v1/todos?limit=5&offset=100');
    expect(beyond.status).toBe(200);
    assertMatchesSchema('PaginatedTodos', beyond.body);
    expect(beyond.body).toMatchObject({ items: [], total: 12, limit: 5, offset: 100 });
  });

  it('returns 400 validation errors matching the ErrorResponse schema for invalid pagination', async () => {
    const aboveMax = await request(app).get('/api/v1/todos?limit=101');
    expect(aboveMax.status).toBe(400);
    assertMatchesSchema('ErrorResponse', aboveMax.body);
    expect(aboveMax.body.error.code).toBe('VALIDATION_ERROR');
    expect(aboveMax.body.error.fieldErrors.limit).toBeTruthy();

    const invalidOffset = await request(app).get('/api/v1/todos?offset=1.5');
    expect(invalidOffset.status).toBe(400);
    assertMatchesSchema('ErrorResponse', invalidOffset.body);
    expect(invalidOffset.body.error.code).toBe('VALIDATION_ERROR');
    expect(invalidOffset.body.error.fieldErrors.offset).toBeTruthy();
  });
});
