import { defineConfig } from "vitest/config"
import { TEST_DATABASE_URL } from "./test/database-url.ts"

// The tests share one database, emptied before each case: files run one at a time.
export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    globalSetup: ["test/global-setup.ts"],
    fileParallelism: false,
    env: { DATABASE_URL: TEST_DATABASE_URL }
  }
})
