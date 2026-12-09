import { NextResponse } from "next/server";
import { z } from "zod";
import { requestEmailCode } from "@/lib/email-code";

export const runtime = "nodejs";

const schema = z.object({
  email: z.string().email(),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "邮箱格式不正确" }, { status: 400 });
  }

  await requestEmailCode(parsed.data.email);
  return NextResponse.json({ ok: true });
}
