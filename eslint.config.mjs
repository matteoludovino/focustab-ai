import js from "@eslint/js"
import reactHooks from "eslint-plugin-react-hooks"
import globals from "globals"
import tseslint from "typescript-eslint"

export default tseslint.config(
  {
    ignores: [
      "build",
      ".plasmo",
      "node_modules",
      "test-results",
      "playwright-report",
      "server/dist",
      "server/src/generated"
    ]
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  { languageOptions: { globals: { ...globals.browser, ...globals.webextensions } } },
  {
    files: ["**/*.tsx", "hooks/**/*.ts"],
    ...reactHooks.configs.flat.recommended
  },
  {
    files: ["e2e/**", "server/**", "**/*.config.{js,mjs,ts,mts}"],
    languageOptions: { globals: globals.node },
    // Playwright fixtures take their dependencies as a destructured first argument, even when empty.
    rules: { "no-empty-pattern": ["error", { allowObjectPatternsAsParameters: true }] }
  }
)
