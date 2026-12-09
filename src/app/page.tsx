import Link from "next/link";
import { auth } from "@/auth";
import { redeemInviteAction } from "@/app/actions/invite";
import { listPublicRooms } from "@/lib/rooms";

export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ error }, session, rooms] = await Promise.all([
    searchParams,
    auth(),
    listPublicRooms(),
  ]);

  return (
    <main className="mx-auto max-w-[1080px] px-8">
      <section className="border-b border-line py-[54px]">
        <p className="label">公开房间 · 此刻 {rooms.length} 间在写 · 今晚已封笔 0 间</p>
        <h1 className="mt-4 font-kai text-[34px] leading-[1.6] tracking-[0.02em]">
          <span className="block">一间房一条故事线，</span>
          <span className="block">一次只有一个句位。</span>
        </h1>
        <p className="mt-[18px] max-w-[640px] text-[13.5px] leading-[1.85] text-grey">
          每人写 1 到 10 个字，写满目标字数自动封笔。故事会被很多人写歪，这是正常的。
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-5 text-[12px]">
          <Link className="text-red underline decoration-red/30 underline-offset-4" href="/rooms/new">
            开一间房
          </Link>
          {session?.user ? (
            <span className="text-grey">已登录：{session.user.email ?? session.user.name}</span>
          ) : (
            <Link className="text-grey underline decoration-line underline-offset-4" href="/login">
              登录
            </Link>
          )}
        </div>
      </section>

      <section className="grid gap-16 py-9 md:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <div className="flex items-baseline justify-between border-b border-line pb-[11px]">
            <span className="label">公开的房间</span>
            <span className="label num">{rooms.length} 间</span>
          </div>

          {error ? <p className="py-4 text-[12px] text-red">{error}</p> : null}

          {rooms.length === 0 ? (
            <p className="py-10 font-kai text-[17px] text-grey">这个故事还没有第一句。</p>
          ) : (
            rooms.map((room, index) => {
              const pct = Math.min(100, (room.sentenceCount / room.targetWords) * 100);
              const live = Boolean(room.lockExpires && room.lockExpires.getTime() > Date.now());
              return (
                <Link
                  key={room.id}
                  href={`/room/${room.slug}`}
                  className="relative grid grid-cols-[24px_minmax(0,1fr)] gap-x-[10px] border-b border-line py-[15px] md:grid-cols-[32px_minmax(0,1fr)_132px] md:gap-x-4"
                >
                  <span className={`pt-[5px] text-[11px] tracking-[0.08em] ${live ? "text-red" : "text-faint"}`}>
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="min-w-0">
                    <span className={`block font-kai text-[17px] tracking-[0.02em] ${live ? "text-ink" : "text-grey"}`}>
                      {room.title}
                      {live ? (
                        <i className="ml-2 align-[0.22em] font-sans text-[10px] not-italic tracking-[0.16em] text-red">此刻</i>
                      ) : null}
                    </span>
                    <span className="mt-[6px] block text-[11.5px] text-grey">
                      {room.sentenceCount} / {room.targetWords} 字 · {live ? "有人在写" : "句位空着"}
                    </span>
                  </span>
                  <span className="hidden pt-[3px] text-right md:block">
                    <span className="block text-[12px] tracking-[0.04em]">
                      {room.sentenceCount} / {room.targetWords}
                    </span>
                    <span className="mt-[5px] block text-[11.5px] text-grey">
                      {live ? "有人在写" : "句位空着"}
                    </span>
                  </span>
                  <i
                    className="absolute bottom-[-1px] left-0 h-px bg-red"
                    style={{ width: `${pct}%`, opacity: live ? 1 : 0.55 }}
                  />
                </Link>
              );
            })
          )}
        </div>

        <aside className="min-w-0">
          <div className="border-b border-line pb-[22px]">
            <p className="label">私密房</p>
            <form action={redeemInviteAction} className="mt-[14px] flex items-center gap-[10px] border-b border-ink pb-[7px] focus-within:border-red">
              <input
                name="code"
                className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[13px] tracking-[0.02em] outline-none placeholder:text-faint"
                placeholder="邀请码"
                aria-label="邀请码"
                required
              />
              <button className="whitespace-nowrap text-[12px] tracking-[0.06em] text-red" type="submit">进入</button>
            </form>
            <p className="mt-[10px] text-[12px] leading-[1.75] text-grey">只有拿到邀请链接的人能看到那条故事线。</p>
          </div>
        </aside>
      </section>

      <footer className="flex flex-col gap-[6px] border-t border-line py-[18px] text-[11.5px] tracking-[0.03em] text-grey md:flex-row md:justify-between">
        <span>接力写，一间房一条故事线</span>
        <span>{session?.user ? "登录后可以接句子" : "你现在是游客 · 登录后才能接句子"}</span>
      </footer>
    </main>
  );
}
