import { execFileSync } from "node:child_process"
import { TEST_DATABASE_URL } from "./database-url.ts"

/** Brings the test database up to the latest migration. */
export default function setup() {
  const env: NodeJS.ProcessEnv = { ...process.env, DATABASE_URL: TEST_DATABASE_URL }
  delete env["DIRECT_DATABASE_URL"]
  execFileSync("npx", ["prisma", "migrate", "deploy"], { stdio: "inherit", env })
}
