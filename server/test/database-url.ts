/** The tests' own database (the compose file creates it), emptied between cases. */
export const TEST_DATABASE_URL =
  process.env["TEST_DATABASE_URL"] ??
  "postgresql://focustab:focustab@localhost:5441/focustab_test"
