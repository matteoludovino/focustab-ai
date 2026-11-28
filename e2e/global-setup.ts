import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { BUILD, GRANTED_BUILD } from "./paths"

/**
 * Checks the build exists, and makes a copy that may read any page. Clicking the toolbar icon grants
 * activeTab, which automation can't do; the copy stands in for that grant in the page AI tests.
 */
export default function globalSetup() {
  if (!existsSync(`${BUILD}/manifest.json`)) {
    throw new Error(`No build in ${BUILD}: run \`npm run build:e2e\` first.`)
  }
  rmSync(GRANTED_BUILD, { recursive: true, force: true })
  cpSync(BUILD, GRANTED_BUILD, { recursive: true })
  const manifestPath = `${GRANTED_BUILD}/manifest.json`
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"))
  manifest.host_permissions = [...(manifest.host_permissions ?? []), "<all_urls>"]
  writeFileSync(manifestPath, JSON.stringify(manifest))
}
