import { migrate } from "drizzle-orm/mysql2/migrator";
import { db, pool } from "../lib/db";

await migrate(db, { migrationsFolder: "drizzle" });
await pool.end();
