import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "./generated/prisma/client.ts"

export type Db = PrismaClient

/** Prisma without its Rust engine, through node-postgres. A small pool: free database plans cap connections. */
export function createDb(databaseUrl: string): Db {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl, max: 5 })
  })
}
