import { randomUUID } from "node:crypto";
import { and, asc, eq, isNotNull, lt } from "drizzle-orm";
import { rooms, sentences } from "@/db/schema";
import { db } from "@/lib/db";
import { getRoomBySlug } from "@/lib/rooms";
import { validateSentence } from "@/lib/sentence-validation";
import type {
  RoomStateDTO,
  SentenceDTO,
} from "@/lib/realtime-types";

const LEASE_MS = 30_000;
const COOLDOWN_MS = 5_000;

type ClaimResult =
  | { ok: true; token: string; expiresAt: string }
  | {
      ok: false;
      code: "not_found" | "finished" | "cooldown" | "locked" | "forbidden";
    };

type SubmitResult =
  | {
      ok: true;
      sentence: SentenceDTO;
      state: RoomStateDTO;
      finished: boolean;
    }
  | {
      ok: false;
      code:
        | "not_found"
        | "finished"
        | "invalid_content"
        | "sensitive_content"
        | "invalid_token"
        | "forbidden";
    };

type ReleaseResult =
  | { ok: true; state: RoomStateDTO }
  | { ok: false; code: "not_found" | "invalid_token" | "forbidden" };

function toSentence(row: typeof sentences.$inferSelect): SentenceDTO {
  return {
    id: row.id,
    seq: row.seq,
    content: row.content,
    userId: row.userId,
    createdAt: row.createdAt.toISOString(),
  };
}

function toState(
  room: typeof rooms.$inferSelect,
  items: (typeof sentences.$inferSelect)[],
): RoomStateDTO {
  const active =
    room.lockExpires && room.lockExpires.getTime() > Date.now()
      ? {
          holderId: room.lockHolder ?? 0,
          expiresAt: room.lockExpires.toISOString(),
        }
      : null;

  return {
    id: room.id,
    slug: room.slug,
    title: room.title,
    targetWords: room.targetWords,
    sentenceCount: room.sentenceCount,
    finished: room.status === 1,
    lock: active,
    cooldownUntil: room.cooldownUntil?.toISOString() ?? null,
    sentences: items.map(toSentence),
  };
}

export async function getRoomState(slug: string): Promise<RoomStateDTO | null> {
  const room = await getRoomBySlug(slug);
  if (!room) return null;

  const items = await db
    .select()
    .from(sentences)
    .where(eq(sentences.roomId, room.id))
    .orderBy(asc(sentences.seq));

  return toState(room, items);
}

export async function getRoomSlugById(id: number) {
  const rows = await db
    .select({ slug: rooms.slug })
    .from(rooms)
    .where(eq(rooms.id, id))
    .limit(1);
  return rows[0]?.slug ?? null;
}

export async function claimLease(slug: string, userId: number): Promise<ClaimResult> {
  let result: ClaimResult | null = null;

  await db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(rooms)
      .where(eq(rooms.slug, slug))
      .for("update")
      .limit(1);
    const room = rows[0];

    if (!room) {
      result = { ok: false, code: "not_found" };
      return;
    }
    if (room.status === 1) {
      result = { ok: false, code: "finished" };
      return;
    }

    const now = Date.now();
    if (room.cooldownUntil && room.cooldownUntil.getTime() > now) {
      result = { ok: false, code: "cooldown" };
      return;
    }

    if (room.lockExpires && room.lockExpires.getTime() > now) {
      if (room.lockHolder !== userId) {
        result = { ok: false, code: "locked" };
        return;
      }
      result = {
        ok: true,
        token: room.lockToken ?? "",
        expiresAt: room.lockExpires.toISOString(),
      };
      return;
    }

    const token = randomUUID();
    const expiresAt = new Date(now + LEASE_MS);
    await tx
      .update(rooms)
      .set({
        lockHolder: userId,
        lockToken: token,
        lockExpires: expiresAt,
        cooldownUntil: null,
      })
      .where(eq(rooms.id, room.id));

    result = { ok: true, token, expiresAt: expiresAt.toISOString() };
  });

  return result ?? { ok: false, code: "forbidden" };
}

export async function submitSentence(
  slug: string,
  userId: number,
  token: string,
  rawContent: string,
): Promise<SubmitResult> {
  const validation = validateSentence(rawContent);
  if (!validation.ok) {
    return { ok: false, code: validation.code };
  }
  const content = validation.content;

  let result: SubmitResult | null = null;

  await db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(rooms)
      .where(eq(rooms.slug, slug))
      .for("update")
      .limit(1);
    const room = rows[0];

    if (!room) {
      result = { ok: false, code: "not_found" };
      return;
    }
    if (room.status === 1) {
      result = { ok: false, code: "finished" };
      return;
    }
    if (
      !room.lockToken ||
      room.lockToken !== token ||
      room.lockHolder !== userId ||
      !room.lockExpires ||
      room.lockExpires.getTime() <= Date.now()
    ) {
      result = { ok: false, code: "invalid_token" };
      return;
    }

    const seq = room.sentenceCount + 1;
    await tx.insert(sentences).values({
      roomId: room.id,
      seq,
      content,
      userId,
    });

    const inserted = await tx
      .select()
      .from(sentences)
      .where(and(eq(sentences.roomId, room.id), eq(sentences.seq, seq)))
      .limit(1);

    const finished = seq >= room.targetWords;
    await tx
      .update(rooms)
      .set({
        sentenceCount: seq,
        status: finished ? 1 : 0,
        lockHolder: null,
        lockToken: null,
        lockExpires: null,
        cooldownUntil: new Date(Date.now() + COOLDOWN_MS),
      })
      .where(eq(rooms.id, room.id));

    const updated = await tx
      .select()
      .from(rooms)
      .where(eq(rooms.id, room.id))
      .limit(1);
    const items = await tx
      .select()
      .from(sentences)
      .where(eq(sentences.roomId, room.id))
      .orderBy(asc(sentences.seq));

    result = {
      ok: true,
      sentence: toSentence(inserted[0]),
      state: toState(updated[0], items),
      finished,
    };
  });

  return result ?? { ok: false, code: "forbidden" };
}

export async function releaseLease(
  slug: string,
  userId: number,
): Promise<ReleaseResult> {
  let result: ReleaseResult | null = null;

  await db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(rooms)
      .where(eq(rooms.slug, slug))
      .for("update")
      .limit(1);
    const room = rows[0];

    if (!room) {
      result = { ok: false, code: "not_found" };
      return;
    }
    if (
      !room.lockToken ||
      room.lockHolder !== userId ||
      !room.lockExpires ||
      room.lockExpires.getTime() <= Date.now()
    ) {
      result = { ok: false, code: "invalid_token" };
      return;
    }

    await tx
      .update(rooms)
      .set({
        lockHolder: null,
        lockToken: null,
        lockExpires: null,
        cooldownUntil: new Date(Date.now() + COOLDOWN_MS),
      })
      .where(eq(rooms.id, room.id));

    const updated = await tx
      .select()
      .from(rooms)
      .where(eq(rooms.id, room.id))
      .limit(1);
    const items = await tx
      .select()
      .from(sentences)
      .where(eq(sentences.roomId, room.id))
      .orderBy(asc(sentences.seq));

    result = { ok: true, state: toState(updated[0], items) };
  });

  return result ?? { ok: false, code: "forbidden" };
}

export async function expireLeases(): Promise<number[]> {
  const affected: number[] = [];

  await db.transaction(async (tx) => {
    const expired = await tx
      .select()
      .from(rooms)
      .where(
        and(
          eq(rooms.status, 0),
          isNotNull(rooms.lockExpires),
          lt(rooms.lockExpires, new Date()),
        ),
      )
      .for("update");

    for (const room of expired) {
      await tx
        .update(rooms)
        .set({
          lockHolder: null,
          lockToken: null,
          lockExpires: null,
          cooldownUntil: new Date(Date.now() + COOLDOWN_MS),
        })
        .where(eq(rooms.id, room.id));
      affected.push(room.id);
    }
  });

  return affected;
}
