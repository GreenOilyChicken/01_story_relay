import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import {
  createInviteAction,
  deleteRoomAction,
  updateRoomAction,
} from "@/app/actions/room";
import { getRoomBySlug } from "@/lib/rooms";

export const dynamic = "force-dynamic";

export default async function RoomSettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ code?: string; saved?: string; error?: string }>;
}) {
  const [{ slug }, query, session] = await Promise.all([
    params,
    searchParams,
    auth(),
  ]);
  const room = await getRoomBySlug(slug);
  if (!room) notFound();
  if (Number(session?.user?.id) !== room.ownerId) redirect(`/room/${slug}`);

  return (
    <main className="mx-auto max-w-[640px] px-8 py-16">
      <Link href={`/room/${slug}`} className="text-[11.5px] text-grey">← 回到房间</Link>
      <p className="label mt-10">房间设置</p>
      <h1 className="mt-3 font-kai text-[28px] font-normal">{room.title}</h1>

      {query.error ? <p className="mt-6 text-[12px] text-red">{query.error}</p> : null}
      {query.saved ? <p className="mt-6 text-[12px] text-green">已保存。</p> : null}

      <form action={updateRoomAction} className="mt-8 space-y-6">
        <input name="roomId" type="hidden" value={room.id} />
        <input name="slug" type="hidden" value={room.slug} />
        <label className="block">
          <span className="label">房间标题</span>
          <input
            className="mt-2 w-full border-0 border-b border-line bg-transparent py-2 font-kai text-[18px] outline-none focus:border-ink"
            name="title"
            defaultValue={room.title}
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
            defaultValue={room.targetWords}
            required
          />
        </label>
        <label className="flex items-center gap-3 text-[13px]">
          <input
            name="isPrivate"
            type="checkbox"
            className="accent-[#B3392B]"
            defaultChecked={Boolean(room.isPrivate)}
          />
          <span>私密房</span>
        </label>
        <button className="h-9 px-5 text-[13px] text-on-red bg-red hover:bg-[#9C2E22]" type="submit">
          保存
        </button>
      </form>

      {room.isPrivate ? (
        <div className="mt-10 border-t border-line pt-6">
          <p className="label">邀请码</p>
          <form action={createInviteAction} className="mt-3">
            <input name="roomId" type="hidden" value={room.id} />
            <input name="slug" type="hidden" value={room.slug} />
            <button className="text-[12px] text-red underline decoration-red/30 underline-offset-4" type="submit">
              生成邀请码
            </button>
          </form>
          {query.code ? <p className="mt-3 font-kai text-[22px] tracking-[0.18em] text-ink">{query.code}</p> : null}
        </div>
      ) : null}

      <div className="mt-10 border-t border-line pt-6">
        <p className="label">删除房间</p>
        <form action={deleteRoomAction} className="mt-3">
          <input name="roomId" type="hidden" value={room.id} />
          <button className="text-[12px] text-red" type="submit">删除这间房</button>
        </form>
      </div>
    </main>
  );
}
