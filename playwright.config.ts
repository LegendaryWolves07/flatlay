import { defineConfig, devices } from '@playwright/test';

/**
 * Runs against the production build. `npm run build` first.
 * SITE=https://host/path/ tests a published copy instead.
 * WebKit ignores mouse input while a Mac's screen is locked; ENGINE=chromium runs the same tests without it.
 */
const engine = process.env.ENGINE === 'chromium' ? ({ browserName: 'chromium' } as const) : {};
const site = process.env.SITE;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 40_000,
  reporter: 'list',
  use: { baseURL: site ?? 'http://localhost:4173', acceptDownloads: true, screenshot: 'only-on-failure' },
  projects: [
    { name: 'iphone', use: { ...devices['iPhone 15 Pro'], ...engine }, testIgnore: /touch/ },
    { name: 'mac', use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 820 }, ...engine }, testIgnore: /touch/ },
    // Real multi-touch and going offline can only be driven in Chromium.
    { name: 'touch', use: { ...devices['Pixel 7'], viewport: { width: 393, height: 780 } }, testMatch: /touch/ },
  ],
  webServer: site ? undefined : { command: 'npm run preview', url: 'http://localhost:4173', reuseExistingServer: true },
});
