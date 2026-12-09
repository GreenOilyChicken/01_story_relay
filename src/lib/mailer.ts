import nodemailer from "nodemailer";

export async function sendEmailCode(email: string, code: string) {
  const host = process.env.SMTP_HOST;

  if (!host) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SMTP_HOST is not configured");
    }
    if (process.env.MAIL_DEBUG !== "false") {
      console.info(`[mail-debug] ${email}: ${code}`);
    }
    return;
  }

  const transport = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: Number(process.env.SMTP_PORT ?? 587) === 465,
    auth: process.env.SMTP_USER
      ? {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASSWORD,
        }
      : undefined,
  });

  await transport.sendMail({
    from: process.env.SMTP_FROM ?? "接力写 <no-reply@example.com>",
    to: email,
    subject: "接力写邮箱验证码",
    text: `你的验证码是 ${code}，10 分钟内有效。`,
  });
}
