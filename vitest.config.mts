import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

export default defineConfig({
  // "~lib/x" is "<root>/lib/x", as in Plasmo.
  resolve: {
    alias: [
      {
        find: /^~(.+)$/,
        replacement: `${fileURLToPath(new URL("./", import.meta.url))}$1`
      }
    ]
  },
  test: { include: ["lib/**/*.test.ts"] }
})
