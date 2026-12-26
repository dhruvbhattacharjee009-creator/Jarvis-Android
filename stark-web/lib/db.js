import { Pool } from "pg";

const globalForJarvis = globalThis;

export const db = globalForJarvis.__jarvisPool || new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
  allowExitOnIdle: true
});

if (process.env.NODE_ENV !== "production") {
  globalForJarvis.__jarvisPool = db;
}
