import { defineConfig } from 'vite-plus';

export default defineConfig({
  lint: {
    ignorePatterns: [
      '**/dist/**',
      '**/node_modules/**',
      '**/src/generated/**',
      '**/coverage/**',
      '**/playwright-report/**',
      '**/test-results/**',
    ],
    overrides: [
      {
        files: ['web-app/**/*.{ts,tsx}'],
        plugins: ['typescript', 'react'],
        env: { browser: true },
      },
      {
        files: ['api/**/*.ts'],
        plugins: ['typescript'],
        env: { node: true },
      },
      {
        files: ['**/*.config.{ts,mts}'],
        plugins: ['typescript'],
        env: { node: true },
      },
    ],
  },
  fmt: {
    ignorePatterns: [
      'specs/**',
      '.specify/**',
      '.opencode/**',
      'contracts/**',
      '**/generated/**',
      'pnpm-lock.yaml',
      '**/dist/**',
      '**/coverage/**',
      '**/playwright-report/**',
      '**/test-results/**',
    ],
    singleQuote: true,
    semi: true,
    printWidth: 100,
  },
});
