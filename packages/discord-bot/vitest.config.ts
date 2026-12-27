import { defineConfig } from 'vitest/config';

// `npm run test:coverage` fails if coverage drops below these; never lower them to make CI pass.
export default defineConfig({
  test: {
    coverage: {
      include: ['*.ts'],
      exclude: ['register.ts', '*.test.ts', 'vitest.config.ts'],
      thresholds: { lines: 90, statements: 90, branches: 90, functions: 90 },
    },
  },
});
