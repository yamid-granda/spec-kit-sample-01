import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prisma } from '../../src/lib/prisma';

const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let migrated = false;

export function ensureTestMigrations(): void {
  if (migrated) {
    return;
  }
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    cwd: apiRoot,
    env: {
      ...process.env,
      DATABASE_URL:
        process.env.DATABASE_URL ??
        'postgresql://postgres:postgres@localhost:5432/todo_test?schema=public',
    },
    stdio: 'pipe',
  });
  migrated = true;
}

export async function resetTodos(): Promise<void> {
  await prisma.todo.deleteMany();
}

export { prisma };
