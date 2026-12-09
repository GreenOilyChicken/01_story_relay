import { createHash, randomInt } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { emailCodes } from "@/db/schema";
import { db } from "@/lib/db";
import { sendEmailCode } from "@/lib/mailer";

const TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function hashCode(email: string, code: string) {
  return createHash("sha256")
    .update(`${process.env.AUTH_SECRET ?? "dev"}:${email}:${code}`)
    .digest("hex");
}

export async function requestEmailCode(rawEmail: string) {
  const email = rawEmail.trim().toLowerCase();
  const code = String(randomInt(100000, 1000000));
  const codeHash = hashCode(email, code);
  const expiresAt = new Date(Date.now() + TTL_MS);

  await db
    .insert(emailCodes)
    .values({ email, codeHash, expiresAt, attempts: 0 })
    .onDuplicateKeyUpdate({
      set: {
        codeHash,
        expiresAt,
        attempts: 0,
        createdAt: sql`CURRENT_TIMESTAMP(3)`,
      },
    });

  await sendEmailCode(email, code);
}

export async function verifyEmailCode(rawEmail: string, code: string) {
  const email = rawEmail.trim().toLowerCase();
  const rows = await db
    .select()
    .from(emailCodes)
    .where(eq(emailCodes.email, email))
    .limit(1);
  const row = rows[0];

  if (!row || row.expiresAt.getTime() < Date.now()) return false;
  if (row.attempts >= MAX_ATTEMPTS) return false;

  if (row.codeHash !== hashCode(email, code)) {
    await db
      .update(emailCodes)
      .set({ attempts: sql`${emailCodes.attempts} + 1` })
      .where(eq(emailCodes.email, email));
    return false;
  }

  await db.delete(emailCodes).where(eq(emailCodes.email, email));
  return true;
}
