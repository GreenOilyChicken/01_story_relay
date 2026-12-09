import { sql } from "drizzle-orm";
import {
  bigint,
  char,
  datetime,
  index,
  int,
  mysqlTable,
  primaryKey,
  tinyint,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable(
  "users",
  {
    id: bigint("id", { mode: "number" }).primaryKey().autoincrement(),
    provider: varchar("provider", { length: 16 }).notNull(),
    login: varchar("login", { length: 64 }).notNull(),
    email: varchar("email", { length: 128 }),
    avatarUrl: varchar("avatar_url", { length: 512 }),
    status: tinyint("status").notNull().default(1),
    createdAt: datetime("created_at", { fsp: 3, mode: "date" })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
  },
  (table) => [uniqueIndex("uk_provider_login").on(table.provider, table.login)],
);

export const inviteCodes = mysqlTable(
  "invite_codes",
  {
    code: varchar("code", { length: 32 }).primaryKey(),
    createdBy: bigint("created_by", { mode: "number" }).notNull(),
    roomId: bigint("room_id", { mode: "number" }),
    usedCount: int("used_count").notNull().default(0),
    maxUses: int("max_uses").notNull().default(5),
    expiresAt: datetime("expires_at", { fsp: 3, mode: "date" }),
    createdAt: datetime("created_at", { fsp: 3, mode: "date" })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
  },
  (table) => [index("idx_created_by").on(table.createdBy)],
);

export const rooms = mysqlTable(
  "rooms",
  {
    id: bigint("id", { mode: "number" }).primaryKey().autoincrement(),
    slug: varchar("slug", { length: 32 }).notNull(),
    title: varchar("title", { length: 64 }).notNull(),
    ownerId: bigint("owner_id", { mode: "number" }).notNull(),
    isPrivate: tinyint("is_private").notNull().default(0),
    targetWords: int("target_words").notNull().default(300),
    status: tinyint("status").notNull().default(0),
    lockHolder: bigint("lock_holder", { mode: "number" }),
    lockToken: char("lock_token", { length: 36 }),
    lockExpires: datetime("lock_expires", { fsp: 3, mode: "date" }),
    cooldownUntil: datetime("cooldown_until", { fsp: 3, mode: "date" }),
    sentenceCount: int("sentence_count").notNull().default(0),
    createdAt: datetime("created_at", { fsp: 3, mode: "date" })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
  },
  (table) => [
    uniqueIndex("uk_slug").on(table.slug),
    index("idx_status_created").on(table.status, table.createdAt),
  ],
);

export const sentences = mysqlTable(
  "sentences",
  {
    id: bigint("id", { mode: "number" }).primaryKey().autoincrement(),
    roomId: bigint("room_id", { mode: "number" }).notNull(),
    seq: int("seq").notNull(),
    content: varchar("content", { length: 32 }).notNull(),
    userId: bigint("user_id", { mode: "number" }).notNull(),
    createdAt: datetime("created_at", { fsp: 3, mode: "date" })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
  },
  (table) => [
    uniqueIndex("uk_room_seq").on(table.roomId, table.seq),
    index("idx_room_created").on(table.roomId, table.createdAt),
  ],
);

export const likes = mysqlTable(
  "likes",
  {
    userId: bigint("user_id", { mode: "number" }).notNull(),
    sentenceId: bigint("sentence_id", { mode: "number" }).notNull(),
    createdAt: datetime("created_at", { fsp: 3, mode: "date" })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
  },
  (table) => [primaryKey({ columns: [table.userId, table.sentenceId] })],
);

export const emailCodes = mysqlTable("email_codes", {
  email: varchar("email", { length: 128 }).primaryKey(),
  codeHash: varchar("code_hash", { length: 64 }).notNull(),
  expiresAt: datetime("expires_at", { fsp: 3, mode: "date" }).notNull(),
  attempts: int("attempts").notNull().default(0),
  createdAt: datetime("created_at", { fsp: 3, mode: "date" })
    .notNull()
    .default(sql`CURRENT_TIMESTAMP(3)`),
});

export type User = typeof users.$inferSelect;
export type Room = typeof rooms.$inferSelect;
