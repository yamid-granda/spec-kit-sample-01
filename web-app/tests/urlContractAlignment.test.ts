import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import {
  DEFAULT_LIMIT,
  DEFAULT_OFFSET,
  LIST_LIMIT_PARAM,
  LIST_OFFSET_PARAM,
  MAX_LIMIT,
} from '../src/lib/listUrlParams';

const contractPath = resolve(process.cwd(), '../contracts/openapi.yaml');
const contract = readFileSync(contractPath, 'utf8');

function parameterBlock(componentName: string): string {
  const marker = `\n    ${componentName}:\n`;
  const start = contract.indexOf(marker);
  expect(start).toBeGreaterThanOrEqual(0);
  const rest = contract.slice(start + marker.length);
  const nextBlock = rest.match(/\n    [A-Za-z]+:/);
  return nextBlock?.index === undefined ? rest : rest.slice(0, nextBlock.index);
}

function numericField(block: string, field: string): string {
  const match = block.match(new RegExp(`^\\s+${field}:\\s+(\\S+)\\s*$`, 'm'));
  expect(match).not.toBeNull();
  return match?.[1] ?? '';
}

describe('URL pagination contract alignment', () => {
  it('uses the OpenAPI Limit parameter name, default, and maximum', () => {
    const limit = parameterBlock('Limit');
    expect(limit).toContain(`name: ${LIST_LIMIT_PARAM}`);
    expect(Number(numericField(limit, 'default'))).toBe(DEFAULT_LIMIT);
    expect(Number(numericField(limit, 'maximum'))).toBe(MAX_LIMIT);
  });

  it('uses the OpenAPI Offset parameter name and default', () => {
    const offset = parameterBlock('Offset');
    expect(offset).toContain(`name: ${LIST_OFFSET_PARAM}`);
    expect(Number(numericField(offset, 'default'))).toBe(DEFAULT_OFFSET);
  });
});
