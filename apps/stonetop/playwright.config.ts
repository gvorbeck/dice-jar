import { defineConfig } from '@playwright/test';

// Browser tests: `npm run test:e2e` starts the Firestore emulator, then this starts the app pointed at it.
// The demo-* project ID and dummy keys mean nothing here can reach the real Firebase project.
const PORT = 5181;
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? 'github' : 'list',
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium' },
    { name: 'phone', testMatch: /a11y\.spec\.ts/, use: { viewport: { width: 390, height: 844 } } }, // a layout fault at this width shows no violation on a desktop; shortcut: width only, no touch emulation, upgrade when a style depends on pointer: coarse
  ],
  webServer: {
    command: `npx vite --mode emulator --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env['CI'],
  },
});
