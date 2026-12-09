import { z } from "zod";

export const roomInputSchema = z.object({
  title: z.string().trim().min(1, "标题不能为空").max(64, "标题最多 64 字"),
  targetWords: z.coerce
    .number()
    .int("目标字数必须是整数")
    .min(50, "目标字数至少 50")
    .max(2000, "目标字数最多 2000"),
  isPrivate: z.boolean(),
});

export const inviteInputSchema = z.object({
  code: z.string().trim().min(4, "邀请码至少 4 位").max(32, "邀请码最多 32 位"),
});

export type RoomInput = z.infer<typeof roomInputSchema>;
