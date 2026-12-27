import { defineConfig } from "@playwright/test";
process.env.NO_PROXY = "127.0.0.1,localhost";
export default defineConfig({
  testDir: "e2e",
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: "http://127.0.0.1:4191",
    channel: process.platform === "win32" ? "msedge" : undefined,
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  webServer: {
    env: { BRIDGELAB_E2E: "1" },
    command:
      "npm run preview -- --host 127.0.0.1 --port 4191 --strictPort --bypass-lock",
    url: "http://127.0.0.1:4191",
  },
});
