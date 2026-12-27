import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  timeout: 120000,
  expect: { timeout: 25000 },
  workers: 1,
  use: {
    baseURL: process.env.BASE_URL || "http://localhost:3000",
    browserName: "chromium",
    viewport: { width: 1440, height: 900 },
    trace: "off",
  },
});
