// Bundles the server into dist/main.js. Our code (and the generated Prisma client) is inlined; installed
// packages stay external and load from node_modules. `node build.mjs --watch` rebuilds on change and
// restarts the server.
import { spawn } from "node:child_process"
import { readFileSync } from "node:fs"
import { context } from "esbuild"

const watch = process.argv.includes("--watch")
const { dependencies } = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8")
)
const external = Object.keys(dependencies)

const ctx = await context({
  entryPoints: ["src/main.ts"],
  outfile: "dist/main.js",
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  sourcemap: true,
  external: [...external, ...external.map((name) => `${name}/*`)],
  // ESM output: give bundled CommonJS helpers a require().
  banner: {
    js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);"
  },
  logLevel: "info"
})

await ctx.rebuild()
if (!watch) {
  await ctx.dispose()
} else {
  await ctx.watch()
  spawn(
    "node",
    [
      "--enable-source-maps",
      "--env-file-if-exists=.env",
      "--watch-path=dist",
      "dist/main.js"
    ],
    {
      stdio: "inherit"
    }
  )
}
