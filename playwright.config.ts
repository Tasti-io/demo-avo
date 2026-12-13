import { defineConfig, devices } from "@playwright/test";

const PORT = 4173;

/**
 * The smoke tests run against the built app (vite preview, which serves api/*.ts in-process
 * through dev/vite-api.ts). No API key is passed and live drafting is switched off, so
 * every draft is a prepared one: the test can never spend money. Publish, sign and verify
 * run for real, over HTTP, against the same server.
 */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"], viewport: { width: 375, height: 812 } } },
  ],
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    env: { DEMO_LIVE_DRAFTS: "false", ANTHROPIC_API_KEY: "", DEMO_SIGNING_SECRET: "" },
  },
});
