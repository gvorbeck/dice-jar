import { defineConfig } from '@playwright/test';

// Browser tests: `npm run test:e2e` starts the Firestore emulator, then this starts the app pointed at it.
// The demo-* project ID and dummy keys mean nothing here can reach the real Firebase project.
const PORT = 5188; // its own port: the other apps and the launch configs use 5180-5187, and a reused server there would be the wrong app
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? 'github' : 'list',
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  webServer: {
    command: `npx vite --mode emulator --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env['CI'],
  },
});
