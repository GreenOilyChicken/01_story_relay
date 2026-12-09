import { randomBytes } from "node:crypto";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { inviteCodes, likes, rooms, sentences } from "@/db/schema";
import { db } from "@/lib/db";
import type { RoomInput } from "@/lib/validation";

function slugify(title: string) {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24);
  return base || "room";
}

export async function listPublicRooms() {
  return db
    .select()
    .from(rooms)
    .where(and(eq(rooms.isPrivate, 0), eq(rooms.status, 0)))
    .orderBy(desc(rooms.createdAt));
}

export async function getRoomBySlug(slug: string) {
  const rows = await db.select().from(rooms).where(eq(rooms.slug, slug)).limit(1);
  return rows[0] ?? null;
}

export async function getRoomById(id: number) {
  const rows = await db.select().from(rooms).where(eq(rooms.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function createRoom(input: RoomInput, ownerId: number) {
  const slug = `${slugify(input.title)}-${randomBytes(3).toString("hex")}`;

  await db.insert(rooms).values({
    slug,
    title: input.title,
    ownerId,
    isPrivate: input.isPrivate ? 1 : 0,
    targetWords: input.targetWords,
  });

  return getRoomBySlug(slug);
}

export async function updateRoom(id: number, input: RoomInput, ownerId: number) {
  const room = await getRoomById(id);
  if (!room || room.ownerId !== ownerId) {
    throw new Error("无权操作这间房");
  }

  await db
    .update(rooms)
    .set({
      title: input.title,
      targetWords: input.targetWords,
      isPrivate: input.isPrivate ? 1 : 0,
    })
    .where(eq(rooms.id, id));

  return getRoomById(id);
}

export async function deleteRoom(id: number, ownerId: number) {
  const room = await getRoomById(id);
  if (!room || room.ownerId !== ownerId) {
    throw new Error("无权操作这间房");
  }

  const sentenceIds = db
    .select({ id: sentences.id })
    .from(sentences)
    .where(eq(sentences.roomId, id));

  await db.delete(likes).where(inArray(likes.sentenceId, sentenceIds));
  await db.delete(sentences).where(eq(sentences.roomId, id));
  await db.delete(inviteCodes).where(eq(inviteCodes.roomId, id));
  await db.delete(rooms).where(eq(rooms.id, id));
}

export async function createInviteCode(
  roomId: number,
  createdBy: number,
  maxUses = 5,
  expiresAt?: Date,
) {
  const code = randomBytes(6)
    .toString("base64url")
    .replace(/[^A-Za-z0-9]/g, "")
    .slice(0, 8)
    .toUpperCase();

  await db.insert(inviteCodes).values({
    code,
    createdBy,
    roomId,
    maxUses,
    expiresAt: expiresAt ?? null,
  });

  return code;
}

export async function redeemInviteCode(rawCode: string, userId: number) {
  const code = rawCode.trim().toUpperCase();
  const rows = await db
    .select()
    .from(inviteCodes)
    .where(
      and(
        eq(inviteCodes.code, code),
        sql`(${inviteCodes.expiresAt} IS NULL OR ${inviteCodes.expiresAt} > NOW(3))`,
      ),
    )
    .limit(1);
  const row = rows[0];

  if (!row?.roomId || row.usedCount >= row.maxUses) return null;

  await db
    .update(inviteCodes)
    .set({ usedCount: sql`${inviteCodes.usedCount} + 1` })
    .where(eq(inviteCodes.code, code));

  return row.roomId;
}

export async function canAccessPrivateRoom(
  room: { id: number; ownerId: number; isPrivate: number },
  userId: number | null,
  code?: string | null,
) {
  if (!room.isPrivate) return true;
  if (userId && room.ownerId === userId) return true;
  if (!userId || !code) return false;

  const roomId = await redeemInviteCode(code, userId);
  return roomId === room.id;
}
