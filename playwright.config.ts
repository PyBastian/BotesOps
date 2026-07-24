import { defineConfig } from "@playwright/test";

const port = Number(process.env.PLAYWRIGHT_PORT) || 4173;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests/browser",
  timeout: 60_000,
  fullyParallel: false,
  // GPU-heavy smoke tests contend for the same software WebGL device in CI.
  // Keep their frame-time measurements isolated instead of weakening budgets.
  workers: 1,
  use: {
    baseURL,
    channel: "chrome",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "pnpm dev",
    url: baseURL,
    env: { ...process.env, VITE_PORT: String(port) },
    reuseExistingServer: process.env.PLAYWRIGHT_REUSE_SERVER === "true",
    timeout: 120_000,
  },
});
