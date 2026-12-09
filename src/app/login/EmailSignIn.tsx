"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";

export default function EmailSignIn({ next }: { next: string }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  async function requestCode() {
    setSending(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth/email-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await response.json()) as { error?: string };
      setMessage(response.ok ? "验证码已发送，10 分钟内有效。" : (data.error ?? "发送失败"));
    } catch {
      setMessage("发送失败，请稍后再试。");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mt-8 border-t border-line pt-6">
      <p className="label">邮箱验证码</p>
      <div className="mt-4 flex gap-3">
        <input
          className="min-w-0 flex-1 border-0 border-b border-line bg-transparent py-2 outline-none placeholder:text-faint focus:border-ink"
          placeholder="you@example.com"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <button
          className="whitespace-nowrap text-[12px] text-red disabled:text-faint"
          type="button"
          disabled={sending || !email}
          onClick={requestCode}
        >
          发送验证码
        </button>
      </div>
      <form
        className="mt-4 flex gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void signIn("credentials", { email, code, redirectTo: next });
        }}
      >
        <input
          className="min-w-0 flex-1 border-0 border-b border-line bg-transparent py-2 font-kai text-[17px] tracking-[0.24em] outline-none placeholder:text-faint focus:border-ink"
          placeholder="6 位验证码"
          inputMode="numeric"
          autoComplete="one-time-code"
          value={code}
          onChange={(event) => setCode(event.target.value)}
        />
        <button
          className="h-8 w-8 shrink-0 place-items-center rounded-sm bg-red text-[16px] text-on-red hover:bg-[#9C2E22] disabled:bg-faint"
          type="submit"
          disabled={!email || code.length !== 6}
        >
          ↑
        </button>
      </form>
      {message ? <p className="mt-3 text-[12px] text-grey">{message}</p> : null}
    </div>
  );
}
