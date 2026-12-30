import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 90000,
  expect: { timeout: 10000 },
  use: { baseURL: "http://127.0.0.1:3199" },
  webServer: {
    // Verificar que el servidor no dependa de require() de módulos ESM.
    env: { NODE_OPTIONS: "--no-experimental-require-module" },
    command: "next start --hostname 127.0.0.1 --port 3199",
    url: "http://127.0.0.1:3199/login",
    timeout: 120000,
  },
});
