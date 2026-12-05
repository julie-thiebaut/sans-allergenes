import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: "html",
  use: {
    baseURL: "http://localhost:4173",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  expect: {
    // Anti-aliasing varies by a few pixels between runs; a layout change moves far more.
    toHaveScreenshot: { maxDiffPixelRatio: 0.002 },
  },
  webServer: {
    // vite build rather than npm run build: the journey runs in the client on its own data, and
    // the prerender step opens every page of the site, which takes far longer than this timeout.
    command:
      "npm run allergen-summary && npx vite build && npm run preview -- --port 4173 --strictPort",
    url: "http://localhost:4173",
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
