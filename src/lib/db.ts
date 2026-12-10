import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import * as schema from "@/db/schema";

const url =
  process.env.DATABASE_URL ??
  "mysql://relay:relay@127.0.0.1:3306/relay_write";

const globalForDb = globalThis as unknown as {
  __relayPool?: ReturnType<typeof createPool>;
};

export const pool =
  globalForDb.__relayPool ??
  createPool({
    uri: url,
    connectionLimit: 10,
    waitForConnections: true,
    allowPublicKeyRetrieval: true,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__relayPool = pool;
}

export const db = drizzle(pool, { schema, mode: "default" });
