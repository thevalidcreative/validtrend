import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Every file shares one test database, so files run one at a time.
    fileParallelism: false,
    globalSetup: "./test/global-setup.ts",
    env: {
      NODE_ENV: "test",
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgres://vt:vt@127.0.0.1:5432/validtrend_test",
      SESSION_SECRET: "test-secret-that-is-long-enough-for-tests",
      ADMIN_PASSWORD: "correct horse battery",
      PUBLIC_URL: "http://localhost:5000",
      RATE_LIMIT_SCALE: "1000",
      LOG_ERRORS: "false",
    },
  },
});
