import { e2eConfig } from '@dice-jar/e2e-helpers';

export default {
  ...e2eConfig(5181),
  projects: [
    { name: 'chromium' },
    { name: 'phone', testMatch: /a11y\.spec\.ts/, use: { viewport: { width: 390, height: 844 } } }, // a layout fault at this width shows no violation on a desktop; shortcut: width only, no touch emulation, upgrade when a style depends on pointer: coarse
  ],
};
