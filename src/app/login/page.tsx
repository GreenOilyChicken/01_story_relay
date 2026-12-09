import Link from "next/link";
import { signIn } from "@/auth";
import EmailSignIn from "./EmailSignIn";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const next = params.next?.startsWith("/") && !params.next.startsWith("//")
    ? params.next
    : "/";

  async function githubSignIn() {
    "use server";
    await signIn("github", { redirectTo: next });
  }

  return (
    <main className="mx-auto max-w-[520px] px-8 py-16">
      <Link href="/" className="text-[11.5px] text-grey">← 回到房间列表</Link>
      <p className="label mt-10">登录接力写</p>
      <h1 className="mt-3 font-kai text-[28px] font-normal leading-[1.4]">登录后才能抢下句位</h1>
      <p className="mt-3 text-[13px] leading-[1.8] text-grey">游客可以围观，但不能写。写歪也是这故事的一部分。</p>

      {params.error ? <p className="mt-6 text-[12px] text-red">登录失败，请重试。</p> : null}

      <form action={githubSignIn} className="mt-8">
        <button
          className="flex h-10 w-full items-center justify-center border border-line text-[13px] tracking-[0.04em] hover:border-ink"
          type="submit"
        >
          使用 GitHub 登录
        </button>
      </form>

      <EmailSignIn next={next} />
    </main>
  );
}
