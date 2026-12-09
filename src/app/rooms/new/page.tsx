import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { createRoomAction } from "@/app/actions/room";

export const dynamic = "force-dynamic";

export default async function NewRoomPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ error }, session] = await Promise.all([searchParams, auth()]);
  if (!session?.user?.id) redirect("/login?next=%2Frooms%2Fnew");

  return (
    <main className="mx-auto max-w-[640px] px-8 py-16">
      <Link href="/" className="text-[11.5px] text-grey">← 回到房间列表</Link>
      <p className="label mt-10">开一间房</p>
      <h1 className="mt-3 font-kai text-[28px] font-normal">给这条故事线起个名字</h1>

      {error ? <p className="mt-6 text-[12px] text-red">{error}</p> : null}

      <form action={createRoomAction} className="mt-8 space-y-6">
        <label className="block">
          <span className="label">房间标题</span>
          <input
            className="mt-2 w-full border-0 border-b border-line bg-transparent py-2 font-kai text-[18px] outline-none placeholder:text-faint focus:border-ink"
            name="title"
            placeholder="地铁末班车"
            maxLength={64}
            required
          />
        </label>
        <label className="block">
          <span className="label">目标字数</span>
          <input
            className="mt-2 w-full border-0 border-b border-line bg-transparent py-2 text-[15px] outline-none focus:border-ink"
            name="targetWords"
            type="number"
            min={50}
            max={2000}
            defaultValue={300}
            required
          />
        </label>
        <label className="flex items-center gap-3 text-[13px]">
          <input name="isPrivate" type="checkbox" className="accent-[#B3392B]" />
          <span>私密房，需要邀请码才能进入</span>
        </label>
        <button
          className="h-9 px-5 text-[13px] tracking-[0.04em] text-on-red bg-red hover:bg-[#9C2E22]"
          type="submit"
        >
          开一间房
        </button>
      </form>
    </main>
  );
}
