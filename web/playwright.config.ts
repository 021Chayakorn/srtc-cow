import os from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const TEST_DB_URL =
  process.env.TEST_DATABASE_URL ??
  "postgres://srtc:srtc_dev_password@localhost:5432/srtc_test";
const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3100";
const E2E_UPLOAD_DIR = path.join(os.tmpdir(), "srtc-e2e-uploads");

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "npx next dev --port 3100",
        url: BASE_URL,
        reuseExistingServer: false,
        timeout: 60_000,
        env: {
          ...process.env,
          DATABASE_URL: TEST_DB_URL,
          UPLOAD_DIR: E2E_UPLOAD_DIR,
        },
      },
});
