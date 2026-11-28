/** Plasmo inlines PLASMO_PUBLIC_* variables (from .env.development / .env.production) at build time. */
declare const process: {
  env: { PLASMO_PUBLIC_API_URL?: string; NODE_ENV?: string }
}
