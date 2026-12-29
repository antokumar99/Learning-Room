import { defineConfig } from "@playwright/test";

const port = 3100;
const dbPort = 27117;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  // Playback tests run in real time, so avoid starving them of CPU.
  workers: 2,
  use: {
    baseURL: `http://localhost:${port}`,
    // Uses the installed Chrome, so no separate browser download is needed.
    channel: "chrome",
  },
  // Runs against the production build: run `npm run build` first.
  webServer: [
    { command: `node scripts/db.mjs --temporary ${dbPort}`, port: dbPort, reuseExistingServer: false },
    {
      command: `npm run start -- -p ${port}`,
      port,
      reuseExistingServer: false,
      env: {
        MONGODB_URI: `mongodb://127.0.0.1:${dbPort}/e2e`,
        BETTER_AUTH_URL: `http://localhost:${port}`,
        SMTP_HOST: "127.0.0.1",
        SMTP_PORT: "2526",
        SMTP_USER: "",
        EMAIL_FROM: "Learning Room <test@example.com>",
        BETTER_AUTH_SECRET: "only-for-tests-only-for-tests-only-for-tests",
      },
    },
  ],
});
