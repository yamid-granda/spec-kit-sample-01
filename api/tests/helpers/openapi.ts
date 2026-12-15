import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv, { type ValidateFunction } from 'ajv';
import addFormats from 'ajv-formats';
import { parse } from 'yaml';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const contractPath = path.join(repoRoot, 'contracts', 'openapi.yaml');
const document = parse(readFileSync(contractPath, 'utf8')) as Record<string, unknown>;

function resolvePointer(pointer: string): unknown {
  const parts = pointer
    .replace(/^#\//, '')
    .split('/')
    .map((part) => part.replace(/~1/g, '/').replace(/~0/g, '~'));
  let current: unknown = document;
  for (const part of parts) {
    if (current === null || typeof current !== 'object' || !(part in current)) {
      throw new Error(`Cannot resolve OpenAPI pointer: ${pointer}`);
    }
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

function dereference(value: unknown, seen = new Set<string>()): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => dereference(item, seen));
  }
  if (value === null || typeof value !== 'object') {
    return value;
  }
  const record = value as Record<string, unknown>;
  if (typeof record.$ref === 'string') {
    if (seen.has(record.$ref)) {
      throw new Error(`Circular OpenAPI reference: ${record.$ref}`);
    }
    const nextSeen = new Set(seen);
    nextSeen.add(record.$ref);
    return dereference(resolvePointer(record.$ref), nextSeen);
  }
  const result: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(record)) {
    result[key] = dereference(entry, seen);
  }
  return result;
}

function getComponentSchema(name: string): unknown {
  const components = document.components as Record<string, unknown> | undefined;
  const schemas = components?.schemas as Record<string, unknown> | undefined;
  if (!schemas || !(name in schemas)) {
    throw new Error(`Unknown OpenAPI schema: ${name}`);
  }
  return dereference(schemas[name]);
}

const ajv = new Ajv({ strict: false, allErrors: true });
addFormats(ajv);
const validators = new Map<string, ValidateFunction>();

function getValidator(key: string, schema: unknown): ValidateFunction {
  const existing = validators.get(key);
  if (existing) {
    return existing;
  }
  const validator = ajv.compile(schema as object);
  validators.set(key, validator);
  return validator;
}

export function assertMatchesSchema(name: string, data: unknown): void {
  const validate = getValidator(`schema:${name}`, getComponentSchema(name));
  if (!validate(data)) {
    throw new Error(
      `Response does not match ${name}: ${ajv.errorsText(validate.errors, { separator: '; ' })}`,
    );
  }
}

export function assertArrayOfSchema(name: string, data: unknown): void {
  const schema = {
    type: 'array',
    items: getComponentSchema(name),
  };
  const validate = getValidator(`array:${name}`, schema);
  if (!validate(data)) {
    throw new Error(
      `Response array does not match ${name}: ${ajv.errorsText(validate.errors, { separator: '; ' })}`,
    );
  }
}
