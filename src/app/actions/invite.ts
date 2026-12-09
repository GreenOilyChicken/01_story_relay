"use server";

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getRoomById, redeemInviteCode } from "@/lib/rooms";
import { inviteInputSchema } from "@/lib/validation";

export async function redeemInviteAction(formData: FormData) {
  const session = await auth();
  const userId = Number(session?.user?.id);
  if (!userId) redirect("/login?next=%2F");

  const parsed = inviteInputSchema.safeParse({
    code: formData.get("code"),
  });
  if (!parsed.success) redirect("/?error=邀请码格式不正确");

  const roomId = await redeemInviteCode(parsed.data.code, userId);
  if (!roomId) redirect("/?error=邀请码无效或已过期");

  const room = await getRoomById(roomId);
  if (!room) redirect("/?error=邀请码对应的房间不存在");

  redirect(`/room/${room.slug}`);
}
