import { defineConfig } from "@playwright/test";
const port = Number(process.env.TEST_PORT || 4173);
const url = "http://127.0.0.1:" + port;
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 90000,
  use: {
    baseURL: url + "/home-studio/",
    viewport: { width: 1360, height: 920 },
    launchOptions: {
      executablePath: process.env.CHROME_PATH,
      args: [
        "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader",
        "--no-sandbox",
      ],
    },
  },
  globalSetup: "./e2e/serve.ts",
});
