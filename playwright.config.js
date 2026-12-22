/**
 * @file Settings for the interface tests in a real browser. They run the built interface without the
 * native side; the native side has its own tests in Rust.
 */
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: { baseURL: 'http://localhost:4173' },
  // Windows shows the interface in Chromium (WebView2), macOS in WebKit.
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Only needed where Playwright's own browser cannot be downloaded.
        launchOptions: { executablePath: process.env.PH_CHROMIUM_PATH || undefined },
      },
    },
    { name: 'webkit', use: devices['Desktop Safari'] },
  ],
  webServer: [
    {
      command: 'pnpm build && pnpm preview --port 4173 --strictPort',
      url: 'http://localhost:4173',
      reuseExistingServer: !process.env.CI,
    },
    {
      // Serves the page with all design parts, which is not part of the app.
      command: 'pnpm dev',
      url: 'http://localhost:1420/tests/gallery/',
      reuseExistingServer: !process.env.CI,
    },
  ],
});
