import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const alias = { '@': '/src' }; // from the Vite root, the folder of the app, so it also works when Vite starts in another folder

/** Vite and the unit tests. The coverage floor belongs to the app: raise it as tests are added, never lower it to make CI pass. */
export const viteConfig = (thresholds: { lines: number; statements: number; branches: number; functions: number }) =>
  defineConfig({
    plugins: [react()],
    resolve: { alias },
    test: {
      include: ['src/**/*.test.ts', 'functions/src/**/*.test.ts'],
      // Screens are covered by the browser tests in e2e/; the floor guards the logic.
      coverage: { include: ['src/**', 'functions/src/**'], exclude: ['**/*.tsx'], thresholds },
    },
  });

/** The tests of firestore.rules, apart from the unit tests so that those run without the emulator. Files share one emulator, so no parallel files. */
export const rulesConfig = defineConfig({
  resolve: { alias },
  test: { include: ['test/**/*.test.ts'], fileParallelism: false, testTimeout: 15000 },
});
