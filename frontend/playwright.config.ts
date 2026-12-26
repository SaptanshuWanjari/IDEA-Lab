import { defineConfig, chromium } from "@playwright/test"
import fs from "fs"

const customExecutable = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
const hasBundledChromium = (() => {
  try {
    return fs.existsSync(chromium.executablePath())
  } catch {
    return false
  }
})()

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60000,
  expect: {
    timeout: 10000,
  },
  retries: 1,
  workers: 1,
  reporter: "list",
  use: {
    trace: "on-first-retry",
    ...(customExecutable
      ? { launchOptions: { executablePath: customExecutable } }
      : !hasBundledChromium
        ? { channel: "chrome" }
        : {}),
  },
  webServer: [
    {
      command: "npm run dev",
      port: 8443,
      timeout: 120 * 1000,
      reuseExistingServer: !process.env.CI,
    },
  ],
})
