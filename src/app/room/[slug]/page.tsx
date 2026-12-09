import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { redeemInviteAction } from "@/app/actions/invite";
import { getRoomState } from "@/lib/lease";
import {
  canAccessPrivateRoom,
  getRoomBySlug,
  listPublicRooms,
} from "@/lib/rooms";
import RoomRealtime from "./RoomRealtime";

export const dynamic = "force-dynamic";

function PrivateRoomGate({ slug }: { slug: string }) {
  return (
    <main className="mx-auto max-w-[520px] px-8 py-20">
      <Link href="/" className="text-[11.5px] text-grey">← 回到房间列表</Link>
      <p className="label mt-10">私密房</p>
      <h1 className="mt-3 font-kai text-[28px] font-normal">这间房需要邀请码</h1>
      <p className="mt-3 text-[13px] leading-[1.8] text-grey">{slug}</p>
      <form action={redeemInviteAction} className="mt-8 flex gap-3 border-b border-ink pb-2 focus-within:border-red">
        <input
          name="code"
          className="min-w-0 flex-1 border-0 bg-transparent font-kai text-[18px] tracking-[0.12em] outline-none placeholder:text-faint"
          placeholder="输入邀请码"
          aria-label="邀请码"
          required
        />
        <button className="whitespace-nowrap text-[12px] text-red" type="submit">进入</button>
      </form>
    </main>
  );
}

export default async function RoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ code?: string }>;
}) {
  const [{ slug }, { code }] = await Promise.all([params, searchParams]);
  const room = await getRoomBySlug(slug);
  if (!room) notFound();

  const session = await auth();
  const userId = session?.user?.id ? Number(session.user.id) : null;
  const allowed = await canAccessPrivateRoom(room, userId, code ?? null);
  if (!allowed) return <PrivateRoomGate slug={slug} />;

  const [state, publicRooms] = await Promise.all([
    getRoomState(slug),
    listPublicRooms(),
  ]);
  if (!state) notFound();

  return (
    <RoomRealtime
      initialState={state}
      otherRooms={publicRooms.map((item) => ({
        id: item.id,
        slug: item.slug,
        title: item.title,
        sentenceCount: item.sentenceCount,
        targetWords: item.targetWords,
      }))}
      userId={userId}
      ownerId={room.ownerId}
    />
  );
}
