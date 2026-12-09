import { asc, eq, inArray } from "drizzle-orm";
import { sentences, users } from "@/db/schema";
import { db } from "@/lib/db";
import { getRoomBySlug } from "@/lib/rooms";

export type FinishedStory = {
  slug: string;
  title: string;
  wordCount: number;
  targetWords: number;
  sentences: string[];
  participants: string[];
};

export async function getFinishedStory(
  slug: string,
): Promise<FinishedStory | null> {
  const room = await getRoomBySlug(slug);
  if (!room || room.status !== 1) return null;

  const items = await db
    .select()
    .from(sentences)
    .where(eq(sentences.roomId, room.id))
    .orderBy(asc(sentences.seq));

  const ids = Array.from(new Set(items.map((item) => item.userId)));
  const people = ids.length
    ? await db.select().from(users).where(inArray(users.id, ids))
    : [];

  return {
    slug: room.slug,
    title: room.title,
    wordCount: room.sentenceCount,
    targetWords: room.targetWords,
    sentences: items.map((item) => item.content),
    participants: people.map((person) => person.login),
  };
}
