import { defineConfig, devices } from '@playwright/test';

// Its own port, not Vite's default 5173: with reuseExistingServer, a dev server already there would be tested instead.
const PORT = 5183;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 2 : 0,
  ...(process.env['CI'] && { workers: 1 }),
  reporter: 'html',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  // Chromium only, like the repo's other apps.
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', testMatch: /a11y\.spec\.ts/, use: { viewport: { width: 390, height: 844 } } }, // a layout fault at this width shows no violation on a desktop; shortcut: width only, no touch emulation, upgrade when a style depends on pointer: coarse
  ],
  // `npm run test:e2e` starts the Auth and Firestore emulators, then this starts the app pointed at them (.env.emulator).
  webServer: {
    command: `npx vite --mode emulator --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env['CI'],
  },
});
