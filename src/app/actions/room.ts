"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import {
  createInviteCode,
  createRoom,
  deleteRoom,
  getRoomById,
  updateRoom,
} from "@/lib/rooms";
import { roomInputSchema } from "@/lib/validation";

async function requireUserId(next: string) {
  const session = await auth();
  const id = Number(session?.user?.id);
  if (!id) redirect(`/login?next=${encodeURIComponent(next)}`);
  return id;
}

function readRoomInput(formData: FormData) {
  return roomInputSchema.safeParse({
    title: formData.get("title"),
    targetWords: formData.get("targetWords"),
    isPrivate: formData.get("isPrivate") === "on",
  });
}

export async function createRoomAction(formData: FormData) {
  const userId = await requireUserId("/rooms/new");
  const parsed = readRoomInput(formData);
  if (!parsed.success) redirect("/rooms/new?error=请检查房间标题和目标字数");

  let room;
  try {
    room = await createRoom(parsed.data, userId);
  } catch {
    redirect("/rooms/new?error=创建房间失败");
  }

  revalidatePath("/");
  redirect(`/room/${room.slug}`);
}

export async function updateRoomAction(formData: FormData) {
  const id = Number(formData.get("roomId"));
  const slug = String(formData.get("slug") ?? "");
  const userId = await requireUserId(`/room/${slug}/settings`);
  const parsed = readRoomInput(formData);

  if (!parsed.success) {
    redirect(`/room/${slug}/settings?error=请检查房间标题和目标字数`);
  }

  try {
    await updateRoom(id, parsed.data, userId);
  } catch {
    redirect(`/room/${slug}/settings?error=无权修改这间房`);
  }

  revalidatePath("/");
  revalidatePath(`/room/${slug}`);
  redirect(`/room/${slug}/settings?saved=1`);
}

export async function deleteRoomAction(formData: FormData) {
  const id = Number(formData.get("roomId"));
  const userId = await requireUserId("/");

  try {
    await deleteRoom(id, userId);
  } catch {
    redirect("/?error=无权删除这间房");
  }

  revalidatePath("/");
  redirect("/");
}

export async function createInviteAction(formData: FormData) {
  const id = Number(formData.get("roomId"));
  const slug = String(formData.get("slug") ?? "");
  const userId = await requireUserId(`/room/${slug}/settings`);
  const room = await getRoomById(id);

  if (!room || room.ownerId !== userId) {
    redirect(`/room/${slug}/settings?error=无权生成邀请码`);
  }

  const code = await createInviteCode(room.id, userId);
  redirect(`/room/${slug}/settings?code=${encodeURIComponent(code)}`);
}
