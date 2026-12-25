import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  workers: 1,
  timeout: 60000,
  expect: { timeout: 10000 },
  use: {
    baseURL: "http://127.0.0.1:3127",
    channel: "msedge",
    viewport: { width: 360, height: 800 },
  },
  webServer: {
    env: { DATABASE_URL: "file:./playwright.db" },
    command: "npx tsx e2e/prepare.ts && npm run start -- -p 3127",
    url: "http://127.0.0.1:3127",
    timeout: 60000,
  },
});
