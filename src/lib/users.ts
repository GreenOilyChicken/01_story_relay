import { and, eq } from "drizzle-orm";
import { users } from "@/db/schema";
import { db } from "@/lib/db";

type Profile = {
  email?: string | null;
  avatarUrl?: string | null;
};

export async function findOrCreateUser(
  provider: "github" | "email",
  login: string,
  profile: Profile,
) {
  const condition = and(eq(users.provider, provider), eq(users.login, login));
  const existing = await db.select().from(users).where(condition).limit(1);

  if (existing[0]) {
    if (profile.email || profile.avatarUrl) {
      await db
        .update(users)
        .set({
          email: profile.email ?? existing[0].email,
          avatarUrl: profile.avatarUrl ?? existing[0].avatarUrl,
        })
        .where(eq(users.id, existing[0].id));
    }
    const updated = await db.select().from(users).where(condition).limit(1);
    return updated[0];
  }

  await db.insert(users).values({
    provider,
    login,
    email: profile.email ?? null,
    avatarUrl: profile.avatarUrl ?? null,
  });

  const created = await db.select().from(users).where(condition).limit(1);
  return created[0];
}
