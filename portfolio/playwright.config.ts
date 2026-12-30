import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  globalSetup: "./tests/wait-for-server.ts",
  forbidOnly: true,
  retries: 0,
  // Lets --shard put each test of a file on its own CI runner. Locally, workers keeps them one at a time.
  fullyParallel: true,
  // My place is drawn on the processor here. Tests beside it would take the time it needs.
  workers: 1,
  reporter: "list",
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:3000",
  },
});
